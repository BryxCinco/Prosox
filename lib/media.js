// Shared helpers for capture, formats and audio decoding.

export function pickMime(kind) {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates =
    kind === 'audio'
      ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

export function extFor(mime = '') {
  if (mime.startsWith('image/')) return mime.split('/')[1] === 'jpeg' ? 'jpg' : 'png';
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.startsWith('text/')) return 'txt';
  return 'webm';
}

export function formatTime(sec) {
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  const m = Math.floor((sec / 60) % 60).toString().padStart(2, '0');
  const h = Math.floor(sec / 3600);
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(text, filename) {
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename);
}

/** Decode any audio/video blob to 16 kHz mono Float32Array (what Whisper expects). */
export async function toWhisperAudio(blob) {
  const buf = await blob.arrayBuffer();
  const ctx = new AudioContext();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(buf);
  } finally {
    ctx.close();
  }
  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const rendered = await off.startRendering();
  return rendered.getChannelData(0);
}

/** Mix several streams' audio tracks into one track (e.g. screen audio + mic). */
export function mixAudio(streams) {
  const withAudio = streams.filter((s) => s && s.getAudioTracks().length);
  if (withAudio.length <= 1) return { track: withAudio[0]?.getAudioTracks()[0] || null, ctx: null };
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  withAudio.forEach((s) => ctx.createMediaStreamSource(s).connect(dest));
  return { track: dest.stream.getAudioTracks()[0], ctx };
}

export function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}
