# ADR-001: Prosox Studio — browser-based recorder + transcription in Next.js

**Status:** Accepted
**Date:** 2026-12-03
**Deciders:** Project owner

## Context
We want one Next.js app that can:
1. Record video (camera + mic)
2. Record audio / voice memos
3. Take screenshots of a screen/window/tab
4. Record the screen (optionally with mic)
5. Convert speech to text — live from mic, and from recorded/uploaded audio or video
6. Extract text from images (OCR) — screenshots or uploaded images

Constraints: student/solo project, no budget for paid APIs, must run locally with `npm run dev`, privacy-friendly (media shouldn't have to leave the machine).

## Decision
**Do everything client-side in the browser.** Next.js (App Router) serves a single-page "studio" UI; capture uses native Web APIs; AI features run in-browser with WebAssembly/ONNX models.

| Feature | Technology |
|---|---|
| Camera / mic recording | `getUserMedia` + `MediaRecorder` (WebM) |
| Screen recording | `getDisplayMedia` + `MediaRecorder`, mic mixed in via Web Audio |
| Screenshot | `getDisplayMedia` → draw one frame to `<canvas>` → PNG |
| Live speech-to-text | Web Speech API (`SpeechRecognition`) — Chrome/Edge |
| File / recording transcription | Whisper (`Xenova/whisper-tiny` / `whisper-base`) via `@huggingface/transformers` in a Web Worker |
| OCR | `tesseract.js` (WASM), English + Filipino |
| Storage | In-memory gallery (object URLs) + download buttons |

## Options Considered

### Option A: Fully client-side (chosen)
| Dimension | Assessment |
|---|---|
| Complexity | Medium |
| Cost | Free — no API keys |
| Scalability | Scales with users' devices; no server load |
| Privacy | Media never leaves the browser |

**Pros:** zero cost, offline after model download, easy to deploy (static-ish Vercel).
**Cons:** first Whisper load downloads ~40–150 MB (cached afterwards); slower on weak laptops; Web Speech live mode is Chrome/Edge-only.

### Option B: Server-side AI (Next.js API routes → OpenAI Whisper / Google Vision)
| Dimension | Assessment |
|---|---|
| Complexity | Medium |
| Cost | Pay per minute / per image; needs API keys |
| Scalability | Good, but upload bandwidth grows with video size |
| Privacy | Media is uploaded to a third party |

**Pros:** higher accuracy, fast on any device.
**Cons:** costs money, needs secrets management, large uploads.

### Option C: Self-hosted backend (Python + faster-whisper + Tesseract)
**Pros:** good accuracy, no per-call cost. **Cons:** second runtime to deploy and maintain, needs a GPU/CPU server — overkill for this scope.

## Trade-off Analysis
The deciding factors are **cost and simplicity**. Option A gives every required feature for free with a single Next.js codebase. Accuracy of `whisper-base` and Tesseract is good enough for clear speech and screen text. Because transcription is isolated behind one hook (`useWhisper`), swapping to Option B later is a contained change (replace the worker call with a `fetch('/api/transcribe')`).

## Consequences
- **Easier:** deploy anywhere, no keys, works offline after first load, private.
- **Harder:** large first-time model download; Safari/Firefox lack live Web Speech (Whisper file mode still works).
- **Revisit:** if accuracy or speed complaints appear → add an optional server route (Option B) behind a toggle. If users need persistence → add IndexedDB storage.

## Action Items
1. [x] Scaffold Next.js App Router project
2. [x] Implement recorders (camera, audio/voice, screen) + screenshot
3. [x] Implement OCR (tesseract.js) and Whisper worker
4. [x] Live dictation via Web Speech API
5. [ ] Optional: IndexedDB persistence for the gallery
6. [ ] Optional: server transcription route for higher accuracy
