'use client';
import { useEffect, useRef, useState } from 'react';
import { formatTime, toWhisperAudio } from '../lib/media';
import TextResult from './TextResult';
import { Glyph } from './Icons';
import { PanelHeader } from './Ui';

const MODELS = [
  { id: 'onnx-community/whisper-tiny', label: 'Tiny — fastest (~40 MB)' },
  { id: 'onnx-community/whisper-base', label: 'Base — balanced (~80 MB)' },
  { id: 'onnx-community/whisper-small', label: 'Small — most accurate (~250 MB)' },
];

const LANGS = [
  ['auto', 'Auto-detect'],
  ['english', 'English'],
  ['tagalog', 'Tagalog / Filipino'],
  ['spanish', 'Spanish'],
  ['japanese', 'Japanese'],
  ['korean', 'Korean'],
  ['chinese', 'Chinese'],
];

/** Speech-to-text for any audio or video file / recording, using Whisper in a Web Worker. */
export default function TranscribePanel({ items, preset, onDone }) {
  const worker = useRef(null);
  const [source, setSource] = useState(null); // { name, blob, url, kind }
  const [model, setModel] = useState(MODELS[0].id);
  const [lang, setLang] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(null);
  const [text, setText] = useState('');
  const [chunks, setChunks] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preset) setSource(preset);
  }, [preset]);

  useEffect(() => () => worker.current?.terminate(), []);

  function getWorker() {
    if (!worker.current) {
      worker.current = new Worker(new URL('../lib/whisper.worker.js', import.meta.url), { type: 'module' });
    }
    return worker.current;
  }

  async function run() {
    if (!source) return;
    setBusy(true);
    setError('');
    setText('');
    setChunks([]);
    setStatus('Decoding audio…');
    try {
      const audio = await toWhisperAudio(source.blob);
      const w = getWorker();
      w.onmessage = ({ data }) => {
        if (data.type === 'status') setStatus(data.text);
        if (data.type === 'progress' && data.data.status === 'progress') {
          setProgress({ file: data.data.file, pct: data.data.progress });
        }
        if (data.type === 'progress' && data.data.status === 'ready') setProgress(null);
        if (data.type === 'result') {
          setText(data.text);
          setChunks(data.chunks);
          setBusy(false);
          setStatus('Done');
          setProgress(null);
          onDone?.({ icon: 'transcribe', title: 'Transcript ready', body: `${data.text.split(/\s+/).filter(Boolean).length} words from ${source.name}` });
        }
        if (data.type === 'error') {
          setError(data.text);
          setBusy(false);
          setStatus('');
          setProgress(null);
        }
      };
      w.postMessage({ audio, model, language: lang }, [audio.buffer]);
    } catch (e) {
      setError(`Could not read audio from this file: ${e.message || e}`);
      setBusy(false);
      setStatus('');
    }
  }

  const media = items.filter((i) => i.kind === 'audio' || i.kind === 'video');

  return (
    <section className="panel">
      <PanelHeader icon="transcribe" title="Audio / video → text">
        Transcribe a recording or any uploaded audio/video file with Whisper — runs entirely in your browser.
      </PanelHeader>

      <div className="options">
        <label className="file">
          Upload file
          <input
            type="file"
            accept="audio/*,video/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setSource({ name: f.name, blob: f, url: URL.createObjectURL(f), kind: f.type.startsWith('video') ? 'video' : 'audio' });
            }}
          />
        </label>
        {media.length > 0 && (
          <label>
            …or pick a recording
            <select value="" onChange={(e) => setSource(media.find((m) => m.id === e.target.value))}>
              <option value="">Choose…</option>
              {media.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {source && (
        <div className="stage compact">
          {source.kind === 'video' ? <video src={source.url} controls /> : <audio src={source.url} controls />}
          <span className="muted">{source.name}</span>
        </div>
      )}

      <div className="options">
        <label>
          Model
          <select value={model} onChange={(e) => setModel(e.target.value)} disabled={busy}>
            {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <label>
          Language
          <select value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="controls-row">
        <button className="btn primary" onClick={run} disabled={!source || busy}>
          <Glyph name="sparkle" /> {busy ? 'Working…' : 'Transcribe'}
        </button>
        {status && <span className="muted">{status}</span>}
      </div>
      {progress && (
        <div className="progress">
          <div style={{ width: `${progress.pct || 0}%` }} />
          <span>{progress.file} — {Math.round(progress.pct || 0)}%</span>
        </div>
      )}
      {error && <p className="error">{error}</p>}

      <TextResult text={text} onChange={setText} filename="transcript.txt" placeholder="Transcript will appear here…" />

      {chunks.length > 1 && (
        <details className="chunks">
          <summary>Timestamps ({chunks.length} segments)</summary>
          <ul>
            {chunks.map((c, i) => (
              <li key={i}>
                <code>{formatTime(c.timestamp[0] ?? 0)}</code> {c.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
