'use client';
import { useEffect, useState } from 'react';
import { useRecorder } from '../lib/useRecorder';
import LevelMeter from './LevelMeter';
import RecordControls from './RecordControls';
import { Empty, PanelHeader } from './Ui';

/**
 * Voice mode  = echo cancellation + noise suppression + auto gain (best for speech).
 * Studio mode = all processing off (music, instruments, raw sound).
 */
export default function AudioPanel({ onSave }) {
  const [mode, setMode] = useState('voice');
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [stream, setStream] = useState(null);
  const [error, setError] = useState('');
  const rec = useRecorder((blob, mime, secs) => {
    setStream(null);
    onSave({
      kind: 'audio',
      source: mode === 'voice' ? 'Voice memo' : 'Audio recording',
      blob,
      mime,
      duration: secs,
    });
  });

  async function loadDevices() {
    const all = await navigator.mediaDevices.enumerateDevices();
    setDevices(all.filter((d) => d.kind === 'audioinput'));
  }

  useEffect(() => {
    loadDevices();
  }, []);

  async function start() {
    setError('');
    const processing = mode === 'voice';
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: processing,
          noiseSuppression: processing,
          autoGainControl: processing,
          channelCount: processing ? 1 : 2,
        },
      });
      loadDevices(); // labels become visible after permission
      setStream(s);
      rec.start(s, 'audio');
    } catch (e) {
      setError(e.message || String(e));
    }
  }

  return (
    <section className="panel">
      <PanelHeader icon="mic" title="Voice & audio recorder">
        Record voice memos or raw audio from any microphone.
      </PanelHeader>

      <div className="stage audio-stage">
        {stream ? <LevelMeter stream={stream} height={140} /> : <Empty icon="mic">Ready to record</Empty>}
      </div>

      <div className="options">
        <div className="segmented">
          <button className={mode === 'voice' ? 'on' : ''} onClick={() => setMode('voice')} disabled={!!stream}>
            Voice memo
          </button>
          <button className={mode === 'studio' ? 'on' : ''} onClick={() => setMode('studio')} disabled={!!stream}>
            Studio (raw)
          </button>
        </div>
        <label>
          Microphone
          <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} disabled={!!stream}>
            <option value="">Default</option>
            {devices.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="controls-row">
        <RecordControls rec={rec} onStart={start} />
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
