'use client';
import { formatTime } from '../lib/media';
import { Glyph } from './Icons';

export default function RecordControls({ rec, onStart, startLabel = 'Start recording', disabled }) {
  const { status, elapsed, stop, pause, resume } = rec;
  return (
    <div className="controls">
      {status === 'idle' ? (
        <button className="btn record" onClick={onStart} disabled={disabled}>
          <Glyph name="record" /> {startLabel}
        </button>
      ) : (
        <>
          <span className={`timer ${status}`}>
            <span className="dot" /> {formatTime(elapsed)} {status === 'paused' && '· paused'}
          </span>
          {status === 'recording' ? (
            <button className="btn" onClick={pause}><Glyph name="pause" /> Pause</button>
          ) : (
            <button className="btn" onClick={resume}><Glyph name="play" /> Resume</button>
          )}
          <button className="btn danger" onClick={stop}><Glyph name="stop" /> Stop &amp; save</button>
        </>
      )}
    </div>
  );
}
