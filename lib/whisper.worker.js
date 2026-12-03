// Runs Whisper speech-to-text off the main thread with transformers.js.
// Messages in:
//   { type: 'load', model }                         → preload, replies { type: 'ready' }
//   { audio, model, language, id?, timestamps? }    → replies { type: 'result', id, text, chunks }
import { pipeline, env } from '@huggingface/transformers';

env.allowLocalModels = false;

let asr = null;
let loadedModel = null;

async function load(model) {
  if (asr && loadedModel === model) return;
  self.postMessage({ type: 'status', text: 'Downloading model (first time only)…' });
  asr = await pipeline('automatic-speech-recognition', model, {
    progress_callback: (p) => self.postMessage({ type: 'progress', data: p }),
  });
  loadedModel = model;
}

self.onmessage = async ({ data }) => {
  const { audio, model, language, id = null, timestamps = true } = data;
  try {
    await load(model);
    if (data.type === 'load') {
      self.postMessage({ type: 'ready' });
      return;
    }
    self.postMessage({ type: 'status', text: 'Transcribing…', id });
    const opts = { task: 'transcribe' };
    // Long files get chunked; short live slices are sent whole.
    if (audio.length > 16000 * 30) Object.assign(opts, { chunk_length_s: 30, stride_length_s: 5 });
    if (timestamps) opts.return_timestamps = true;
    if (language && language !== 'auto') opts.language = language;
    const out = await asr(audio, opts);
    self.postMessage({ type: 'result', id, text: out.text.trim(), chunks: out.chunks || [] });
  } catch (e) {
    self.postMessage({ type: 'error', id, text: e?.message || String(e) });
  }
};
