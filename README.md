# X (Twitter) Video Download API for Python and Node.js

`twitter-suprsonic` downloads public X (Twitter) video posts from Node.js servers as MP4 (720p/1080p) or audio-only MP3/M4A, transcribes videos directly from the post URL, and generates SRT/WebVTT subtitles.

Zero runtime dependencies (Node 18+ `fetch`), no X developer API key, no session cookies, no headless browser, and no proxies to maintain.

Prefer no-code in the browser? Bulk-download up to 1,000 public X/Twitter videos at [suprsonic.ai/twitter-video-downloader](https://suprsonic.ai/twitter-video-downloader?utm_source=twitter-suprsonic&utm_medium=npm) or compare options at [suprsonic.ai/compare/twitter-video-download-api](https://suprsonic.ai/compare/twitter-video-download-api?utm_source=twitter-suprsonic&utm_medium=npm).

```js
import { downloadTwitterVideo } from "twitter-suprsonic";

const res = await downloadTwitterVideo("https://x.com/SpaceX/status/1845442658397049011", {
  quality: "720",
  format: "mp4",
  outputDir: "./videos",
});
console.log(res.savedPath, res.downloadUrl);
```

## In Python

```python
import os
import requests

video = requests.post(
    "https://suprsonic.ai/v1/video/download",
    headers={"Authorization": f"Bearer {os.environ['SUPRSONIC_API_KEY']}"},
    json={"url": "https://x.com/SpaceX/status/1845442658397049011", "quality": "720"},
    timeout=180,
).json()["data"]
print(video["filename"], video["download_url"])  # the MP4, behind a link that works for an hour
```

`"format": "mp3"` or `"m4a"` gives the sound alone. [`examples/download.py`](examples/download.py) does the whole job with nothing to
install: it waits for a long video, saves the file and says why when one is refused.

```bash
python examples/download.py "https://x.com/SpaceX/status/1845442658397049011"
```

## Install

```bash
npm install twitter-suprsonic
export SUPRSONIC_API_KEY=omk_...
```

A key comes with **25 free credits** once your email is confirmed (no card, enough for 8 videos): [get a free API key](https://suprsonic.ai/get-api-key?utm_source=twitter-suprsonic&utm_medium=npm).

## Download X / Twitter Videos as MP4 or MP3/M4A

```js
import { downloadTwitterVideo, getTwitterVideoInfo } from "twitter-suprsonic";

// Full MP4 download (3 credits; accepts x.com, twitter.com, /video/1, or numeric status ID)
const video = await downloadTwitterVideo("https://x.com/SpaceX/status/1845442658397049011", {
  quality: "720",
  format: "mp4",
  outputDir: "./videos",
});

// Audio only as MP3 (2 credits)
const audio = await downloadTwitterVideo("1845442658397049011", {
  format: "mp3",
  outputDir: "./audio",
});

// Metadata only (1 credit)
const info = await getTwitterVideoInfo("https://x.com/SpaceX/status/1845442658397049011");
console.log(info.title, info.duration_seconds);
```

## Transcribe or Generate SRT/VTT Subtitles Directly

Pass a public X / Twitter video URL straight to `transcribeTwitterVideo` or `generateTwitterSubtitles` without downloading the file locally:

```js
import { transcribeTwitterVideo, generateTwitterSubtitles } from "twitter-suprsonic";

const transcript = await transcribeTwitterVideo("https://x.com/SpaceX/status/1845442658397049011");
console.log(transcript.text);

const { subtitles } = await generateTwitterSubtitles("https://x.com/SpaceX/status/1845442658397049011", {
  format: "srt",
});
console.log(subtitles);
```

## CLI

```bash
# Save MP4 (3 credits)
npx twitter-suprsonic https://x.com/SpaceX/status/1845442658397049011 --out ./videos

# Save MP3 audio (2 credits)
npx twitter-suprsonic https://x.com/SpaceX/status/1845442658397049011 --audio --out ./audio

# Print metadata JSON (1 credit)
npx twitter-suprsonic https://x.com/SpaceX/status/1845442658397049011 --info

# Print transcript (3 credits up to 10 min)
npx twitter-suprsonic https://x.com/SpaceX/status/1845442658397049011 --transcribe

# Print SRT subtitles (2 credits up to 10 min)
npx twitter-suprsonic https://x.com/SpaceX/status/1845442658397049011 --subtitles srt
```

## Pricing

| Action | Credits | Notes |
|---|---|---|
| Download X / Twitter video as MP4 | 3 credits | 720p or 1080p MP4 |
| Download audio only as MP3 or M4A | 2 credits | Direct extraction |
| Fetch metadata (`getTwitterVideoInfo`) | 1 credit | Title, author, duration, thumbnail |
| Transcribe video from URL | 3 credits | First 10 min (+1 cr per extra 2 min), speaker labels & timestamps |
| Generate SRT / WebVTT subtitles | 2 credits | First 10 min (+1 cr per extra 2 min) |
| Protected, deleted, or failed request | **0 credits** | Failed calls are never billed |

25 credits are free on email confirmation. One-time credit packs, valid for 12 months, start at **$9 for 500 credits** (~166 videos) and **$25 for 2,000 credits** (~666 videos), with no monthly subscription ([see plans and packs](https://suprsonic.ai/plans?utm_source=twitter-suprsonic&utm_medium=npm)).

## Scope

Works on public X / Twitter video posts (and also supports YouTube, TikTok, Instagram Reels, Facebook, and 1,000+ other sites). Protected accounts, deleted posts, and image-only posts return a clear error and cost 0 credits.

Made by [Suprsonic](https://suprsonic.ai/twitter-video-downloader?utm_source=twitter-suprsonic&utm_medium=npm), MIT licensed, not affiliated with X Corp.

## Run in Docker (`linux/amd64` & `linux/arm64`)

Run from any server, Mac, Linux host, or CI pipeline with zero Node setup or proxies:

```bash
docker run --rm \
  -v "$PWD/videos:/videos" \
  -e SUPRSONIC_API_KEY="omk_your_key" \
  suprsonicai/twitter-video-downloader "https://x.com/user/status/1800000000000000000" --out /videos
```

- **Docker Hub:** `suprsonicai/twitter-video-downloader:latest`
- **GHCR:** `ghcr.io/founden-bot/twitter-suprsonic:latest`
- **Browser tool:** [suprsonic.ai/twitter-video-downloader](https://suprsonic.ai/twitter-video-downloader?utm_source=dockerhub&utm_medium=twitter_video_downloader)
- **Free API key (25 credits, no card):** [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key?utm_source=dockerhub&utm_medium=twitter-video-downloader)
- **Pro Annual Pass ($290 for 24,000 credits valid for 12 months):** [suprsonic.ai/get-api-key?buy_pack=annual_pro_290](https://suprsonic.ai/get-api-key?buy_pack=annual_pro_290&utm_source=dockerhub&utm_medium=twitter-video-downloader)

## 1-Click Login, Official MCP OCI Containers & Self-Serve Pricing

- **1-click terminal login (saves `~/.config/suprsonic/key`, 25 free credits, no card):** `uvx suprsonic login`
- **Multi-arch Docker & Official MCP Registry OCI:** `docker run --rm suprsonicai/twitter-video-downloader` (plus `docker run --rm -i suprsonicai/video-mcp-server` with 1-click in-chat device login)
- **Scale on Stripe (failed calls cost $0):** [Start 7-day Pro trial ($0 today, then $29/mo)](https://suprsonic.ai/app/subscription?plan=pro&sent_by=twitter_suprsonic&screen_hint=signup) | [$9 Starter Pack (500 cr)](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=github&utm_medium=twitter_suprsonic) | [$29 Developer Pack (2,500 cr)](https://suprsonic.ai/get-api-key?buy_pack=dev_29&utm_source=github&utm_medium=twitter_suprsonic) | [$290 Pro Annual Pass (24,000 cr)](https://suprsonic.ai/get-api-key?buy_pack=annual_pro_290&utm_source=github&utm_medium=twitter_suprsonic)

## Direct S3 / R2 Delivery, 50 Clips for 3 Credits & Credit Packs

- **Direct S3 / Cloudflare R2 / GCS upload (`upload_url`):** Stream finished MP4, MP3, or M4A files straight into your bucket (`npm install youtube-to-s3 youtube-to-r2` or `pip install youtube-to-s3`).
- **Frame-accurate clipping (`start_seconds` / `end_seconds`):** Cut up to **50 clips from one video within 24 hours for 3 credits total** (`npm install video-clip-suprsonic`).
- **Hosted Video MCP (Claude, Codex, Cursor, ChatGPT):** `https://suprsonic.ai/v1/mcp/video` ([Setup](https://suprsonic.ai/mcp?utm_source=github&utm_medium=readme&utm_campaign=x-gh)).
- **Prepaid packs (valid 12 months, no subscription) & Pro plan (failed calls cost 0 credits):**
  - [Starter Pack ($9 once, 500 credits)](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=github&utm_medium=readme&utm_campaign=x-gh)
  - [Builder Pack ($25 once, 2,000 credits)](https://suprsonic.ai/get-api-key?buy_pack=builder_2000&utm_source=github&utm_medium=readme&utm_campaign=x-gh)
  - [Pro Plan ($29/mo, 2,000 credits/mo, 7-day free trial)](https://suprsonic.ai/plans?plan=pro&utm_source=github&utm_medium=readme&utm_campaign=x-gh)
