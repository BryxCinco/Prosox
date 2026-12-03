'use client';
import { useEffect, useRef, useState } from 'react';
import { useRecorder } from '../lib/useRecorder';
import { stopStream } from '../lib/media';
import RecordControls from './RecordControls';
import { Glyph } from './Icons';
import { Empty, PanelHeader } from './Ui';

const RES = { '480p': [640, 480], '720p': [1280, 720], '1080p': [1920, 1080] };

export default function CameraPanel({ onSave }) {
  const video = useRef(null);
  const [stream, setStream] = useState(null);
  const [res, setRes] = useState('720p');
  const [mic, setMic] = useState(true);
  const [mirror, setMirror] = useState(true);
  const [error, setError] = useState('');
  const rec = useRecorder((blob, mime, secs) => {
    setStream(null);
    onSave({ kind: 'video', source: 'Camera', blob, mime, duration: secs });
  });

  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  useEffect(() => () => stopStream(stream), [stream]);

  async function openCamera() {
    setError('');
    try {
      const [w, h] = RES[res];
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: w }, height: { ideal: h } },
        audio: mic ? { echoCancellation: true, noiseSuppression: true } : false,
      });
      setStream(s);
      return s;
    } catch (e) {
      setError(e.message || String(e));
    }
  }

  async function startRecording() {
    const s = stream || (await openCamera());
    if (s) rec.start(s, 'video');
  }

  function snapshot() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const g = c.getContext('2d');
    if (mirror) {
      g.translate(c.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(v, 0, 0);
    c.toBlob((blob) => onSave({ kind: 'image', source: 'Camera photo', blob, mime: 'image/png' }), 'image/png');
  }

  const idle = rec.status === 'idle';

  return (
    <section className="panel">
      <PanelHeader icon="camera" title="Camera recorder">
        Record video from your webcam with microphone audio, or snap a photo.
      </PanelHeader>

      <div className="stage">
        {stream ? (
          <>
            <video ref={video} autoPlay playsInline muted className={mirror ? 'mirror' : ''} />
            {!idle && <span className="rec-badge">REC</span>}
          </>
        ) : (
          <Empty icon="camera">Camera is off</Empty>
        )}
      </div>

      <div className="options">
        <label>
          Quality
          <select value={res} onChange={(e) => setRes(e.target.value)} disabled={!!stream}>
            {Object.keys(RES).map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} disabled={!!stream} /> Microphone
        </label>
        <label className="check">
          <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror preview
        </label>
      </div>

      <div className="controls-row">
        {!stream ? (
          <button className="btn" onClick={openCamera}><Glyph name="power" /> Turn on camera</button>
        ) : (
          idle && (
            <>
              <button className="btn" onClick={snapshot}><Glyph name="photo" /> Take photo</button>
              <button className="btn ghost" onClick={() => setStream(null)}><Glyph name="power" /> Turn off</button>
            </>
          )
        )}
        <RecordControls rec={rec} onStart={startRecording} />
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
