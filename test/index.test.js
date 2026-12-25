import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  downloadTwitterVideo,
  generateTwitterSubtitles,
  getTwitterVideoInfo,
  normalizeTwitterUrl,
  transcribeTwitterVideo,
} from "../index.js";

test("normalizeTwitterUrl canonicalizes x.com, twitter.com, /video/1, /i/web/status, and numeric IDs", () => {
  assert.equal(
    normalizeTwitterUrl("https://twitter.com/SpaceX/status/1845442658397049011/video/1?s=20"),
    "https://x.com/SpaceX/status/1845442658397049011",
  );
  assert.equal(
    normalizeTwitterUrl("https://mobile.twitter.com/i/web/status/1845442658397049011"),
    "https://x.com/i/status/1845442658397049011",
  );
  assert.equal(
    normalizeTwitterUrl("1845442658397049011"),
    "https://x.com/i/status/1845442658397049011",
  );
  assert.throws(() => normalizeTwitterUrl(""), /Pass an X \/ Twitter/);
});

test("downloadTwitterVideo polls processing job and writes file to outputDir", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tw-suprsonic-"));
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (calls.length === 1) {
      return new Response(
        JSON.stringify({ success: true, data: { status: "processing", job_id: "vdl_tw1", retry_after_seconds: 1 } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (calls.length === 2) {
      return new Response(
        JSON.stringify({
          success: true,
          credits_used: 3,
          data: {
            status: "done",
            job_id: "vdl_tw1",
            download_url: "https://files.test/x-clip.mp4",
            filename: "spacex-catch.mp4",
            quality: "720",
            format: "mp4",
            duration_seconds: 59.2,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("XMP4BYTES", { status: 200 });
  };

  try {
    const res = await downloadTwitterVideo("https://twitter.com/SpaceX/status/1845442658397049011/video/1", {
      apiKey: "omk_test",
      outputDir: dir,
      fetchImpl,
      sleepImpl: async () => {},
    });
    assert.equal(res.status, "done");
    assert.equal(res.creditsUsed, 3);
    assert.equal(calls[0].body.url, "https://x.com/SpaceX/status/1845442658397049011");
    assert.match(calls[0].headers["User-Agent"], /^twitter-suprsonic\//);
    assert.equal(calls[1].body.job_id, "vdl_tw1");
    assert.equal(await readFile(res.savedPath, "utf8"), "XMP4BYTES");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("info, transcribe, and subtitles endpoints return structured fields", async () => {
  const fetchImpl = async (url) => {
    if (url.endsWith("/v1/video/info")) {
      return new Response(JSON.stringify({ success: true, credits_used: 1, data: { title: "Mechazilla catch" } }));
    }
    if (url.endsWith("/v1/audio/transcribe")) {
      return new Response(JSON.stringify({ success: true, credits_used: 3, data: { text: "Booster has been caught" } }));
    }
    return new Response(JSON.stringify({ success: true, credits_used: 2, data: { vtt: "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nBooster caught\n" } }));
  };

  const info = await getTwitterVideoInfo("1845442658397049011", { apiKey: "omk_test", fetchImpl });
  assert.equal(info.title, "Mechazilla catch");
  assert.equal(info.creditsUsed, 1);

  const tr = await transcribeTwitterVideo("1845442658397049011", { apiKey: "omk_test", fetchImpl });
  assert.equal(tr.text, "Booster has been caught");

  const sub = await generateTwitterSubtitles("1845442658397049011", { format: "vtt", apiKey: "omk_test", fetchImpl });
  assert.match(sub.subtitles, /WEBVTT/);
});
