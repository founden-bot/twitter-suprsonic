/**
 * X / Twitter video download API client for Node.js (MP4, MP3/M4A audio, metadata, transcription, SRT/VTT subtitles).
 * Zero runtime dependencies: runs on Node 18+ fetch with no X developer API key, no cookies, no headless browser, and no proxies.
 */

import { createWriteStream, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export const VERSION = "0.1.3";
export const DEFAULT_BASE_URL = "https://suprsonic.ai";
export const KEY_URL =
  "https://suprsonic.ai/get-api-key?utm_source=twitter-suprsonic&utm_medium=npm";

const USER_AGENT = `twitter-suprsonic/${VERSION}`;

function savedKey() {
  try {
    const root = (process.env.XDG_CONFIG_HOME || "").trim() || join(homedir(), ".config");
    return readFileSync(join(root, "suprsonic", "key"), "utf8").trim();
  } catch {
    return "";
  }
}

function resolveKey(apiKey) {
  const key = (apiKey ?? process.env.SUPRSONIC_API_KEY ?? savedKey()).trim();
  if (!key) {
    throw new Error(
      `Run \`npx suprsonic-ai-sdk login\` or \`uvx suprsonic login\` (25 free credits, no card, saves ~/.config/suprsonic/key), set SUPRSONIC_API_KEY, or pass { apiKey }. Key page: ${KEY_URL}`,
    );
  }
  return key;
}

function normalizeBase(baseUrl) {
  return (baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function normalizeTwitterUrl(urlOrStatusId) {
  const trimmed = String(urlOrStatusId ?? "").trim();
  if (!trimmed) {
    throw new Error("Pass an X / Twitter post URL or numeric status ID.");
  }
  if (/^\d{8,22}$/.test(trimmed)) {
    return `https://x.com/i/status/${trimmed}`;
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error("Pass a valid X / Twitter post URL or numeric status ID.");
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www|mobile|m)\./, "");
  if (host === "x.com" || host === "twitter.com") {
    const steps = parsed.pathname.split("/").filter(Boolean);
    if (steps.length >= 3 && (steps[1] === "status" || steps[1] === "statuses") && /^\d{8,22}$/.test(steps[2])) {
      const handle = /^[A-Za-z0-9_]{1,30}$/.test(steps[0]) ? steps[0] : "i";
      return `https://x.com/${handle}/status/${steps[2]}`;
    }
    if (steps.length >= 4 && steps[0] === "i" && steps[1] === "web" && steps[2] === "status" && /^\d{8,22}$/.test(steps[3])) {
      return `https://x.com/i/status/${steps[3]}`;
    }
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  throw new Error("Pass an X / Twitter post URL (x.com/.../status/...) or numeric status ID.");
}

async function postJson(endpoint, body, { apiKey, baseUrl, fetchImpl = globalThis.fetch } = {}) {
  const key = resolveKey(apiKey);
  const url = `${normalizeBase(baseUrl)}${endpoint}`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.success) {
    const err = payload?.error ?? payload?.detail ?? {};
    const errObj = typeof err === "object" && err !== null ? err : { message: String(err) };
    const baseMsg = errObj.message || errObj.detail || errObj.title || `HTTP ${response.status}`;
    const payUrl = errObj.payment_url || null;
    const alt = errObj.alternative_action || null;
    let message = baseMsg;
    if (payUrl && !message.includes(payUrl)) {
      message = `${message} (${payUrl})`;
    } else if (alt && !message.includes(alt)) {
      message = `${message} ${alt}`;
    }
    const error = new Error(message);
    error.status = response.status;
    error.code = errObj.code ?? null;
    error.paymentUrl = payUrl;
    throw error;
  }
  return payload;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Download a public X / Twitter video post as MP4 (3 credits) or extract audio as MP3/M4A (2 credits).
 * Automatically polls when the download is queued or retrying. Pass `outputDir` or `outputPath` to save to disk.
 * Protected accounts, deleted posts, or image-only posts return a clear error and cost 0 credits.
 */
export async function downloadTwitterVideo(urlOrStatusId, options = {}) {
  const {
    quality = "720",
    format = "mp4",
    startSeconds,
    endSeconds,
    webhookUrl,
    outputDir,
    outputPath,
    maxWaitMs = 10 * 60 * 1000,
    apiKey,
    baseUrl,
    fetchImpl = globalThis.fetch,
    sleepImpl = sleep,
  } = options;

  const url = normalizeTwitterUrl(urlOrStatusId);
  const requestBody = { url, quality, format };
  if (startSeconds !== undefined) requestBody.start_seconds = startSeconds;
  if (endSeconds !== undefined) requestBody.end_seconds = endSeconds;
  if (webhookUrl !== undefined) requestBody.webhook_url = webhookUrl;

  let payload = await postJson("/v1/video/download", requestBody, { apiKey, baseUrl, fetchImpl });
  let data = payload.data ?? {};
  const deadline = Date.now() + maxWaitMs;

  while (!webhookUrl && data.status === "processing" && data.job_id) {
    if (Date.now() >= deadline) {
      throw new Error(`X / Twitter video download timed out while processing (job_id: ${data.job_id})`);
    }
    const waitSeconds = Number(data.retry_after_seconds ?? 5);
    await sleepImpl(Math.max(0, Math.min(waitSeconds * 1000, deadline - Date.now())));
    payload = await postJson("/v1/video/download", { job_id: data.job_id }, { apiKey, baseUrl, fetchImpl });
    data = payload.data ?? {};
  }

  let savedPath = null;
  if ((outputDir || outputPath) && data.download_url) {
    const target = outputPath || join(outputDir, basename(data.filename || `x-video.${format}`));
    if (outputDir) await mkdir(outputDir, { recursive: true });
    const fileResp = await fetchImpl(data.download_url, { headers: { "User-Agent": USER_AGENT } });
    if (!fileResp.ok || !fileResp.body) {
      throw new Error(`Failed to fetch X / Twitter video bytes: HTTP ${fileResp.status}`);
    }
    await pipeline(Readable.fromWeb(fileResp.body), createWriteStream(target));
    savedPath = target;
  }

  return {
    status: data.status ?? "done",
    downloadUrl: data.download_url ?? null,
    expiresAt: data.expires_at ?? null,
    filename: data.filename ?? null,
    filesizeMb: data.filesize_mb ?? null,
    durationSeconds: data.duration_seconds ?? null,
    quality: data.quality ?? quality,
    format: data.format ?? format,
    title: data.title ?? null,
    jobId: data.job_id ?? null,
    creditsUsed: payload.credits_used ?? 0,
    savedPath,
  };
}

/**
 * Inspect metadata of a public X / Twitter video post (1 credit; 0 if unavailable).
 */
export async function getTwitterVideoInfo(urlOrStatusId, options = {}) {
  const { apiKey, baseUrl, fetchImpl } = options;
  const url = normalizeTwitterUrl(urlOrStatusId);
  const payload = await postJson("/v1/video/info", { url }, { apiKey, baseUrl, fetchImpl });
  return { ...payload.data, creditsUsed: payload.credits_used ?? 0 };
}

/**
 * Transcribe a public X / Twitter video post directly from its URL with timestamps and optional speaker labels.
 * 3 credits for the first 10 minutes (+1 credit per extra 2 minutes); 0 credits if unavailable.
 */
export async function transcribeTwitterVideo(urlOrStatusId, options = {}) {
  const {
    language,
    speakerLabels = true,
    maxWaitMs = 10 * 60 * 1000,
    apiKey,
    baseUrl,
    fetchImpl = globalThis.fetch,
    sleepImpl = sleep,
  } = options;

  const url = normalizeTwitterUrl(urlOrStatusId);
  const body = { audio_url: url, speaker_labels: speakerLabels };
  if (language) body.language = language;

  let payload = await postJson("/v1/audio/transcribe", body, { apiKey, baseUrl, fetchImpl });
  let data = payload.data ?? {};
  const deadline = Date.now() + maxWaitMs;

  while (data.status === "processing") {
    if (Date.now() >= deadline) {
      throw new Error("X / Twitter video transcription timed out while processing");
    }
    const waitSeconds = Number(data.retry_after_seconds ?? 5);
    await sleepImpl(Math.max(0, Math.min(waitSeconds * 1000, deadline - Date.now())));
    payload = await postJson("/v1/audio/transcribe", body, { apiKey, baseUrl, fetchImpl });
    data = payload.data ?? {};
  }

  return {
    text: data.text ?? data.transcript ?? "",
    language: data.language ?? null,
    durationSeconds: data.duration_seconds ?? data.duration ?? null,
    utterances: data.utterances ?? [],
    title: data.title ?? null,
    creditsUsed: payload.credits_used ?? 0,
  };
}

/**
 * Generate SRT or WebVTT subtitles directly from a public X / Twitter video URL (2 credits up to 10 minutes).
 */
export async function generateTwitterSubtitles(urlOrStatusId, options = {}) {
  const { format = "srt", language, apiKey, baseUrl, fetchImpl } = options;
  const url = normalizeTwitterUrl(urlOrStatusId);
  const body = { url, format };
  if (language) body.language = language;
  const payload = await postJson("/v1/subtitles/generate", body, { apiKey, baseUrl, fetchImpl });
  return {
    format,
    subtitles: payload.data?.subtitles ?? payload.data?.srt ?? payload.data?.vtt ?? payload.data?.content ?? "",
    language: payload.data?.language ?? null,
    creditsUsed: payload.credits_used ?? 0,
  };
}
