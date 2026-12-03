'use client';
import { useEffect, useRef, useState } from 'react';
import { useRecorder } from '../lib/useRecorder';
import { mixAudio, stopStream } from '../lib/media';
import RecordControls from './RecordControls';
import { Empty, PanelHeader } from './Ui';

export default function ScreenPanel({ onSave }) {
  const video = useRef(null);
  const [preview, setPreview] = useState(null);
  const [systemAudio, setSystemAudio] = useState(true);
  const [mic, setMic] = useState(true);
  const [webcam, setWebcam] = useState(false);
  const [camStream, setCamStream] = useState(null);
  const camVideo = useRef(null);
  const [error, setError] = useState('');

  const rec = useRecorder((blob, mime, secs) => {
    setPreview(null);
    setCamStream(null);
    onSave({ kind: 'video', source: 'Screen recording', blob, mime, duration: secs });
  });

  useEffect(() => {
    if (video.current) video.current.srcObject = preview;
  }, [preview]);
  useEffect(() => {
    if (camVideo.current) camVideo.current.srcObject = camStream;
  }, [camStream]);
  useEffect(() => () => stopStream(camStream), [camStream]);

  async function start() {
    setError('');
    let display, micStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: systemAudio,
      });
      if (mic) {
        micStream = await navigator.mediaDevices
          .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
          .catch(() => null);
      }
      if (webcam) {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } }).catch(() => null);
        setCamStream(cam);
      }
      const { track, ctx } = mixAudio([display, micStream]);
      const out = new MediaStream([...display.getVideoTracks(), ...(track ? [track] : [])]);
      setPreview(display);
      rec.start(out, 'video', { streams: [display, micStream].filter(Boolean), ctx });
    } catch (e) {
      stopStream(display);
      stopStream(micStream);
      if (e.name !== 'NotAllowedError') setError(e.message || String(e));
    }
  }

  return (
    <section className="panel">
      <PanelHeader icon="screen" title="Screen recorder">
        Capture your whole screen, a window, or a browser tab — with system audio and your mic.
      </PanelHeader>

      <div className="stage">
        {preview ? (
          <>
            <video ref={video} autoPlay playsInline muted />
            <span className="rec-badge">REC</span>
            {camStream && <video ref={camVideo} autoPlay playsInline muted className="pip mirror" />}
          </>
        ) : (
          <Empty icon="screen">Choose what to share when you press Start</Empty>
        )}
      </div>

      <div className="options">
        <label className="check">
          <input type="checkbox" checked={systemAudio} onChange={(e) => setSystemAudio(e.target.checked)} disabled={!!preview} />
          System / tab audio
        </label>
        <label className="check">
          <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} disabled={!!preview} /> Microphone
        </label>
        <label className="check">
          <input type="checkbox" checked={webcam} onChange={(e) => setWebcam(e.target.checked)} disabled={!!preview} />
          Webcam bubble (preview only)
        </label>
      </div>

      <div className="controls-row">
        <RecordControls rec={rec} onStart={start} startLabel="Start screen recording" />
      </div>
      {error && <p className="error">{error}</p>}
      <p className="hint">Tip: tick “Share tab audio / system audio” in the browser’s share dialog to capture sound.</p>
    </section>
  );
}
