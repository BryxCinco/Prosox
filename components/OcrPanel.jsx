'use client';
import { useEffect, useRef, useState } from 'react';
import TextResult from './TextResult';
import { Glyph } from './Icons';
import { Empty, PanelHeader } from './Ui';

const LANGS = [
  ['eng', 'English'],
  ['eng+fil', 'English + Filipino'],
  ['fil', 'Filipino'],
  ['spa', 'Spanish'],
  ['jpn', 'Japanese'],
  ['kor', 'Korean'],
  ['chi_sim', 'Chinese (Simplified)'],
];

/** Image → text with tesseract.js. Accepts uploads, pasted images (Ctrl+V) and gallery screenshots. */
export default function OcrPanel({ items, preset, onDone }) {
  const [source, setSource] = useState(null);
  const [lang, setLang] = useState('eng');
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const workerRef = useRef({ worker: null, lang: null });

  useEffect(() => {
    if (preset) setSource(preset);
  }, [preset]);

  // Paste an image from the clipboard.
  useEffect(() => {
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (file) setSource({ name: 'Pasted image', blob: file, url: URL.createObjectURL(file) });
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  useEffect(() => () => workerRef.current.worker?.terminate(), []);

  async function run() {
    if (!source) return;
    setBusy(true);
    setError('');
    setText('');
    setPct(0);
    try {
      const { createWorker } = await import('tesseract.js');
      let { worker } = workerRef.current;
      if (!worker || workerRef.current.lang !== lang) {
        await worker?.terminate();
        setStatus('Loading OCR language data…');
        worker = await createWorker(lang.split('+'), 1, {
          // Self-hosted copies (see scripts/copy-tesseract.mjs); language data still comes from the CDN.
          workerPath: '/tesseract/worker.min.js',
          corePath: '/tesseract/core',
          workerBlobURL: false,
          errorHandler: (e) => setError(String(e?.message || e)),
          logger: (m) => {
            if (m.status) setStatus(m.status);
            if (typeof m.progress === 'number') setPct(Math.round(m.progress * 100));
          },
        });
        workerRef.current = { worker, lang };
      }
      const { data } = await worker.recognize(source.blob);
      setText(data.text.trim());
      setStatus(`Done · confidence ${Math.round(data.confidence)}%`);
      onDone?.({ icon: 'ocr', title: 'Text extracted', body: `${Math.round(data.confidence)}% confidence · ${source.name}` });
    } catch (e) {
      setError(e.message || String(e));
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  const images = items.filter((i) => i.kind === 'image');

  return (
    <section className="panel">
      <PanelHeader icon="ocr" title="Image → text (OCR)">
        Extract text from screenshots, photos or any image. Tip: you can paste an image with Ctrl+V.
      </PanelHeader>

      <div className="options">
        <label className="file">
          Upload image
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setSource({ name: f.name, blob: f, url: URL.createObjectURL(f) });
            }}
          />
        </label>
        {images.length > 0 && (
          <label>
            …or pick a screenshot
            <select value="" onChange={(e) => setSource(images.find((m) => m.id === e.target.value))}>
              <option value="">Choose…</option>
              {images.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        )}
        <label>
          Language
          <select value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="stage">
        {source ? <img src={source.url} alt={source.name} /> : <Empty icon="ocr">Upload, paste (Ctrl+V) or pick an image</Empty>}
      </div>

      <div className="controls-row">
        <button className="btn primary" onClick={run} disabled={!source || busy}>
          <Glyph name="sparkle" /> {busy ? 'Reading…' : 'Extract text'}
        </button>
        {status && <span className="muted">{status}{busy && pct ? ` · ${pct}%` : ''}</span>}
      </div>
      {error && <p className="error">{error}</p>}

      <TextResult text={text} onChange={setText} filename="ocr-text.txt" placeholder="Extracted text will appear here…" />
    </section>
  );
}
