// Live PCM capture + slicing for near-real-time Whisper transcription.

const WORKLET = `
class PcmCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(4096); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('pcm-capture', PcmCapture);
`;

/**
 * Mixes the given streams' audio, and returns:
 *  - track: one mixed audio track (for MediaRecorder)
 *  - ctx:   the AudioContext (close it when done)
 * and calls onPcm(Float32Array) with mono samples at ctx.sampleRate.
 */
export async function startLiveCapture(streams, onPcm) {
  const ctx = new AudioContext();
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);

  const dest = ctx.createMediaStreamDestination();
  const tap = new AudioWorkletNode(ctx, 'pcm-capture', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [1],
    channelCount: 1,
    channelCountMode: 'explicit',
    channelInterpretation: 'speakers',
  });
  // The tap must be pulled by the graph to run, but we don't want to hear it twice.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  tap.connect(mute).connect(ctx.destination);
  tap.port.onmessage = (e) => onPcm(e.data);

  streams
    .filter((s) => s && s.getAudioTracks().length)
    .forEach((s) => {
      const src = ctx.createMediaStreamSource(s);
      src.connect(dest);
      src.connect(tap);
    });

  if (ctx.state === 'suspended') await ctx.resume();
  return { ctx, track: dest.stream.getAudioTracks()[0] };
}

/** Growable PCM buffer that hands out slices cut at quiet moments, so words aren't split. */
export class PcmSlicer {
  constructor(rate) {
    this.rate = rate;
    this.parts = [];
    this.length = 0;
    this.consumed = 0; // samples already handed out → timestamp of next slice
  }

  push(samples) {
    this.parts.push(samples);
    this.length += samples.length;
  }

  get seconds() {
    return this.length / this.rate;
  }

  flat() {
    const out = new Float32Array(this.length);
    let o = 0;
    for (const p of this.parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }

  /** Cut a slice ending at the quietest 60 ms within the last `searchSec` seconds (or take all with force). */
  take({ searchSec = 1.5, force = false } = {}) {
    const all = this.flat();
    let cut = all.length;
    if (!force) {
      const win = Math.round(0.06 * this.rate);
      const from = Math.max(win, all.length - Math.round(searchSec * this.rate));
      let best = Infinity;
      for (let end = all.length; end - win >= from; end -= Math.round(win / 2)) {
        let e = 0;
        for (let i = end - win; i < end; i++) e += all[i] * all[i];
        if (e < best) {
          best = e;
          cut = end - Math.round(win / 2);
        }
      }
    }
    const slice = all.subarray(0, cut);
    const rest = all.slice(cut);
    this.parts = rest.length ? [rest] : [];
    this.length = rest.length;
    const startSec = this.consumed / this.rate;
    this.consumed += cut;
    return { samples: slice, startSec, seconds: cut / this.rate };
  }
}

export function rms(samples) {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
  return Math.sqrt(s / Math.max(1, samples.length));
}

/** Linear-interpolation resample to 16 kHz (what Whisper wants). */
export function to16k(samples, rate) {
  if (rate === 16000) return Float32Array.from(samples);
  const ratio = rate / 16000;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio;
    const i0 = Math.floor(x);
    const i1 = Math.min(i0 + 1, samples.length - 1);
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * (x - i0);
  }
  return out;
}

// Whisper tends to "hear" these in silence or noise.
const TAGS_ONLY = /^(\s*[\[(][^\])]*[\])]\s*)+$/;
const QUIET_HALLUCINATIONS = /^\s*(thank you\.?|thanks for watching!?|you\.?|bye\.?)\s*$/i;
export function cleanLine(text, quiet = false) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t || TAGS_ONLY.test(t)) return '';
  if (quiet && QUIET_HALLUCINATIONS.test(t)) return '';
  return t;
}
