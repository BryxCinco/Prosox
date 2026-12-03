'use client';
import { useEffect, useRef } from 'react';
import { formatTime } from '../lib/media';

/**
 * Captions shown in an always-on-top Document Picture-in-Picture window.
 * It lives in its own React root inside that window, so it carries its own CSS.
 */
export const CAPTION_CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    background: #0a0a0a; color: #fff; overflow: hidden;
    font-family: 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .cap { height: 100vh; display: flex; flex-direction: column; }
  .bar {
    display: flex; align-items: center; gap: 8px; padding: 6px 10px; font-size: 12px;
    background: #141414; border-bottom: 1px solid rgba(255,255,255,.08); color: rgba(255,255,255,.7);
  }
  .live { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #fff;
    background: #C20232; padding: 1px 8px; border-radius: 2px; font-size: 11px; letter-spacing: .04em; }
  .live::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #fff; animation: blink 1s infinite; }
  .idle { background: rgba(255,255,255,.12); }
  .idle::before { display: none; }
  .sp { flex: 1; }
  button {
    all: unset; cursor: pointer; padding: 2px 8px; border-radius: 2px; color: #fff; font-size: 12px;
    background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.08);
  }
  button:hover { background: rgba(255,255,255,.16); }
  button.stop { background: #C20232; border-color: transparent; font-weight: 600; }
  .lines { flex: 1; overflow-y: auto; padding: 10px 16px 14px; display: flex; flex-direction: column; gap: 6px; scrollbar-width: thin; }
  .line { line-height: 1.35; font-weight: 600; color: rgba(255,255,255,.5); animation: in .35s cubic-bezier(.2,1.4,.4,1); }
  .line:last-of-type { color: #fff; }
  .line small { font-size: 11px; font-weight: 400; color: #DF6FA0; margin-right: 8px; font-variant-numeric: tabular-nums; }
  .wait { color: rgba(255,255,255,.5); font-style: italic; margin: auto; text-align: center; font-size: 14px; }
  .dots { display: flex; gap: 4px; padding: 2px 0 0 2px; }
  .dots span { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,.5); animation: b 1s infinite; }
  .dots span:nth-child(2) { animation-delay: .15s; } .dots span:nth-child(3) { animation-delay: .3s; }
  @keyframes blink { 50% { opacity: .2; } }
  @keyframes b { 50% { transform: translateY(-3px); opacity: .4; } }
  @keyframes in { from { opacity: 0; transform: translateY(8px); } }

  /* Compact "chat head" mode */
  .mini { height: 100vh; display: flex; align-items: center; gap: 12px; padding: 0 12px; cursor: pointer;
    background: linear-gradient(135deg, #161616, #0a0a0a); }
  .mini:hover { background: linear-gradient(135deg, #1e1e1e, #101010); }
  .orb { position: relative; flex: none; width: 46px; height: 46px; display: grid; place-items: center;
    animation: pop .5s cubic-bezier(.2,1.4,.4,1); }
  .orb svg { width: 40px; height: 40px; filter: drop-shadow(0 4px 10px rgba(239,34,75,.35)); }
  .orb.rec::after { content: ''; position: absolute; inset: -1px; border-radius: 0; border: 2px solid #ff4d6d;
    animation: ring 1.6s ease-out infinite; }
  .mtext { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
  .mtop { display: flex; align-items: center; gap: 8px; font-size: 11px; color: rgba(255,255,255,.65); }
  .mline { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mline.dim { color: rgba(255,255,255,.5); font-weight: 400; font-style: italic; }
  .mbtns { display: flex; gap: 6px; }
  @keyframes ring { 0% { opacity: .9; transform: scale(.9); } 100% { opacity: 0; transform: scale(1.25); } }
  @keyframes pop { 0% { transform: scale(.3); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
`;

/** The Prosox Studio logo, self-contained for the PiP window. */
function LogoMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <>
      <rect x="0.5" y="0.5" width="31" height="31" fill="#0A0A0A" stroke="#2E2E2E" />
      <path d="M25 0.5h6.5V7Z" fill="#EF224B" />
      <path d="M9 5v22M9 5h10l5 5v3l-5 5H9" stroke="#fff" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" fill="none" />
      <circle cx="16" cy="11.5" r="2.4" fill="#EF224B" />
      <path d="M15 27v-3" stroke="#9B51B4" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M19 27v-5.5" stroke="#DF6FA0" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M23 27v-2.5" stroke="#EF224B" strokeWidth="2.2" strokeLinecap="square" />
    </>
    </svg>
  );
}

export default function FloatingCaptions({ lines, working, lag, phase, status, elapsed, fontSize, onFont, onStop, compact, onToggleCompact }) {
  const box = useRef(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines, working]);

  const recording = status === 'recording';
  const label =
    phase === 'loading' ? 'Loading model…' : phase === 'finishing' ? 'Finishing…' : status === 'paused' ? 'PAUSED' : recording ? 'LIVE' : 'READY';

  if (compact) {
    const last = lines[lines.length - 1];
    return (
      <div className="mini" onClick={onToggleCompact} title="Click to show full captions">
        <span className={`orb ${recording ? 'rec' : ''}`}><LogoMark /></span>
        <div className="mtext">
          <div className="mtop">
            <span className={`live ${recording && phase === 'live' ? '' : 'idle'}`}>{label}</span>
            {status !== 'idle' && <span>{formatTime(elapsed)} · ~{Math.round(lag)}s</span>}
          </div>
          <div className={`mline ${last ? '' : 'dim'}`}>{last ? last.text : working ? 'Transcribing…' : 'Listening…'}</div>
        </div>
        <div className="mbtns" onClick={(e) => e.stopPropagation()}>
          <button onClick={onToggleCompact} title="Show full captions">⤢</button>
          {status !== 'idle' && <button className="stop" onClick={onStop} title="Stop recording">■</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="cap">
      <div className="bar">
        <span className={`live ${recording && phase === 'live' ? '' : 'idle'}`}>{label}</span>
        {status !== 'idle' && <span>{formatTime(elapsed)} · ~{Math.round(lag)}s behind</span>}
        <span className="sp" />
        <button onClick={onToggleCompact} title="Shrink to a small floating icon">▁ Mini</button>
        <button onClick={() => onFont(-2)} title="Smaller text">A−</button>
        <button onClick={() => onFont(2)} title="Bigger text">A+</button>
        {status !== 'idle' && <button className="stop" onClick={onStop}>■ Stop</button>}
      </div>
      <div className="lines" ref={box} style={{ fontSize }}>
        {!lines.length && (
          <p className="wait">
            {status === 'idle' ? 'Start a meeting recording in Prosox Studio — captions will show up here.' : 'Waiting for someone to speak…'}
          </p>
        )}
        {lines.slice(-30).map((l) => (
          <div key={l.id} className="line">
            <small>{formatTime(l.t)}</small>
            {l.text}
          </div>
        ))}
        {working && <div className="dots"><span /><span /><span /></div>}
      </div>
    </div>
  );
}
