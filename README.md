# Prosox Studio (Next.js)

All-in-one browser recorder + converter. Nothing is uploaded — everything runs locally in the browser.

| Tab | What it does | Tech |
|---|---|---|
| 🎥 Camera | Record webcam video + mic, take photos | `getUserMedia`, `MediaRecorder` |
| 🎙️ Voice & audio | Voice memos (noise suppression) or raw studio audio, live waveform | `getUserMedia`, Web Audio |
| 🖥️ Screen record | Screen/window/tab + system audio + mic | `getDisplayMedia`, audio mixing |
| 📷 Screenshot | Capture a screen/window/tab with optional delay | `getDisplayMedia` → canvas |
| 👥 Meeting mode | Record a Meet/Zoom/Teams call (tab or system audio + mic) with a **live transcript** ~3–8 s behind; saves the recording and a timestamped `.txt`. **Floating captions** window stays on top of every app (Zoom, Discord, Teams…) |  `getDisplayMedia`, AudioWorklet, Whisper on ~6 s slices cut at quiet points |
| 💬 Live dictation | Real-time speech-to-text from the mic | Web Speech API (Chrome/Edge) |
| 📝 Audio/video → text | Transcribe recordings or uploaded files, with timestamps | Whisper via `@huggingface/transformers` (Web Worker) |
| 🔤 Image → text | OCR for screenshots/photos, paste with Ctrl+V | `tesseract.js` (self-hosted worker + WASM) |

Every recording lands in the **Library** panel, where you can download it, transcribe it, or run OCR on it.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 in Chrome or Edge. Camera, mic and screen capture only work on `localhost` or HTTPS.

## Notes
- The first transcription downloads the Whisper model (Tiny ≈ 40 MB). After that the browser caches it.
- OCR language data downloads once per language.
- Recordings are WebM (MP4 on Safari). They live in memory, so download anything you want to keep before closing the tab.
- Architecture rationale: [`docs/ADR-001-media-studio.md`](docs/ADR-001-media-studio.md)

## Structure
```
app/            layout, page (tabs + library), globals.css
components/     one panel per feature + Gallery, RecordControls, LevelMeter, TextResult
lib/            media helpers, useRecorder hook, whisper.worker.js
scripts/        copy-tesseract.mjs (copies OCR worker/WASM into public/)
docs/           ADR
```
