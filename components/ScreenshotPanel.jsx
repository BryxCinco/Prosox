'use client';
import { useState } from 'react';
import { stopStream } from '../lib/media';
import { Glyph } from './Icons';
import { Empty, PanelHeader } from './Ui';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function ScreenshotPanel({ onSave, onOcr }) {
  const [delay, setDelay] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [last, setLast] = useState(null);
  const [error, setError] = useState('');

  async function capture() {
    setError('');
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const v = document.createElement('video');
      v.srcObject = stream;
      v.muted = true;
      await v.play();
      for (let i = delay; i > 0; i--) {
        setCountdown(i);
        await wait(1000);
      }
      setCountdown(0);
      // Let a couple of frames render so we don't grab a black frame.
      await wait(150);
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const item = onSave({ kind: 'image', source: 'Screenshot', blob, mime: 'image/png' });
      setLast(item);
    } catch (e) {
      if (e.name !== 'NotAllowedError') setError(e.message || String(e));
    } finally {
      stopStream(stream);
      setCountdown(0);
    }
  }

  return (
    <section className="panel">
      <PanelHeader icon="screenshot" title="Screenshot">
        Grab a still image of a screen, window or tab. Then pull the text out of it with OCR.
      </PanelHeader>

      <div className="stage">
        {countdown ? (
          <div className="countdown" key={countdown}>{countdown}</div>
        ) : last ? (
          <img src={last.url} alt="Last screenshot" />
        ) : (
          <Empty icon="screenshot">No screenshot yet</Empty>
        )}
      </div>

      <div className="options">
        <label>
          Delay
          <select value={delay} onChange={(e) => setDelay(Number(e.target.value))}>
            <option value={0}>None</option>
            <option value={3}>3 seconds</option>
            <option value={5}>5 seconds</option>
            <option value={10}>10 seconds</option>
          </select>
        </label>
      </div>

      <div className="controls-row">
        <button className="btn primary" onClick={capture} disabled={!!countdown}><Glyph name="photo" /> Take screenshot</button>
        {last && <button className="btn" onClick={() => onOcr(last)}><Glyph name="sparkle" /> Extract text</button>}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
