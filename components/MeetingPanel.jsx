'use client';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FloatingCaptions, { CAPTION_CSS } from './FloatingCaptions';
import { useRecorder } from '../lib/useRecorder';
import { downloadText, formatTime, stopStream } from '../lib/media';
import { PcmSlicer, cleanLine, rms, startLiveCapture, to16k } from '../lib/liveAudio';
import RecordControls from './RecordControls';
import { Glyph } from './Icons';
import { Empty, PanelHeader } from './Ui';

const MODELS = [
  { id: 'onnx-community/whisper-tiny', label: 'Tiny — fastest, best for live' },
  { id: 'onnx-community/whisper-base', label: 'Base — more accurate, needs a fast PC' },
];
const LANGS = [
  ['auto', 'Auto-detect'],
  ['english', 'English'],
  ['tagalog', 'Tagalog / Filipino'],
];
const SILENCE = 0.004; // RMS below this = nobody talking, skip
const QUIET = 0.02; // quiet slices are where Whisper hallucinates "Thank you."

const DEMO_SCRIPT = [
  'Good morning everyone, simulan na natin ang meeting.',
  'Una sa agenda, yung update sa project timeline.',
  'Tapos na yung design, ongoing na yung development.',
  'Target natin matapos ang testing bago mag-Friday.',
  'May tanong ba kayo bago tayo tumuloy sa next item?',
  'Sige, i-share ko yung screen para makita ninyo.',
  'Okay na lahat, salamat sa inyong lahat!',
];

const FULL_SIZE = { width: 560, height: 210 };
const MINI_SIZE = { width: 360, height: 76 };

// Rasterise the SVG app icon once, for Windows notifications (they don't take SVG).
let iconPng = null;
function notificationIcon() {
  if (iconPng) return iconPng;
  iconPng = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      c.getContext('2d').drawImage(img, 0, 0, 128, 128);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(undefined);
    img.src = '/icon.svg';
  });
  return iconPng;
}

const asText = (lines) => lines.map((l) => `[${formatTime(l.t)}] ${l.text}`).join('\n');

/**
 * Meeting mode: records a meeting tab (or the whole screen) + your mic,
 * and transcribes it live by sending ~6 s slices to Whisper in a Web Worker.
 */
export default function MeetingPanel({ onSave }) {
  const [model, setModel] = useState(MODELS[0].id);
  const [lang, setLang] = useState('auto');
  const [chunkSec, setChunkSec] = useState(6);
  const [saveAs, setSaveAs] = useState('video');
  const [useMic, setUseMic] = useState(true);

  const [phase, setPhase] = useState('idle'); // idle | loading | live | finishing
  const [modelPct, setModelPct] = useState(0);
  const [lines, setLines] = useState([]);
  const [working, setWorking] = useState(false);
  const [lag, setLag] = useState(0);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [warn, setWarn] = useState('');
  const [copied, setCopied] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);
  const [pipOnTop, setPipOnTop] = useState(false);
  const [pipOpen, setPipOpen] = useState(false);
  const [autoPip, setAutoPip] = useState(true);
  const [fontSize, setFontSize] = useState(22);
  const [pipCompact, setPipCompact] = useState(false);
  const pipCompactRef = useRef(false);
  pipCompactRef.current = pipCompact;
  const pipAuto = useRef(false);
  const recordingNote = useRef(null);
  const pipWin = useRef(null);
  const pipRoot = useRef(null);

  const video = useRef(null);
  const listRef = useRef(null);
  const worker = useRef(null);
  const loadedModel = useRef(null);
  const ready = useRef(false);
  const slicer = useRef(null);
  const queue = useRef([]);
  const busy = useRef(null);
  const finishing = useRef(false);
  const paused = useRef(false);
  const linesRef = useRef([]);
  const cfg = useRef({});
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  cfg.current = { model, lang, chunkSec };

  // ---------- transcription queue ----------
  function updateLag() {
    const queued = queue.current.reduce((s, j) => s + j.seconds, 0);
    setLag(queued + (busy.current?.seconds || 0) + (slicer.current?.seconds || 0));
  }

  function enqueue({ samples, startSec, seconds }) {
    const level = rms(samples);
    if (level < SILENCE || seconds < 0.3) return;
    queue.current.push({ audio: to16k(samples, slicer.current.rate), startSec, seconds, quiet: level < QUIET });
  }

  function pump() {
    updateLag();
    if (busy.current || !ready.current) return;
    if (!queue.current.length) return maybeFinish();
    const job = queue.current.shift();
    busy.current = job;
    setWorking(true);
    const { model: m, lang: l } = cfg.current;
    worker.current.postMessage({ audio: job.audio, model: m, language: l, id: job.startSec, timestamps: false }, [job.audio.buffer]);
  }

  function maybeFinish() {
    if (!finishing.current || busy.current || queue.current.length) return;
    finishing.current = false;
    const text = asText(linesRef.current);
    if (text) {
      onSaveRef.current({
        kind: 'text',
        source: 'Meeting transcript',
        blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
        mime: 'text/plain',
        text,
      });
    }
    setPhase('idle');
    setLag(0);
  }

  function getWorker() {
    if (worker.current) return worker.current;
    const w = new Worker(new URL('../lib/whisper.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      if (data.type === 'progress' && data.data.status === 'progress' && data.data.file?.endsWith('.onnx')) {
        setModelPct(Math.round(data.data.progress || 0));
      }
      if (data.type === 'ready') {
        ready.current = true;
        loadedModel.current = cfg.current.model;
        setPhase((p) => (p === 'loading' ? 'live' : p));
        pump();
      }
      if (data.type === 'result' || data.type === 'error') {
        const job = busy.current;
        busy.current = null;
        setWorking(false);
        if (data.type === 'error') setError(data.text);
        const text = data.type === 'result' ? cleanLine(data.text, job?.quiet) : '';
        if (text) {
          linesRef.current = [...linesRef.current, { id: `${job.startSec}`, t: job.startSec, text }];
          setLines(linesRef.current);
        }
        pump();
      }
    };
    worker.current = w;
    return w;
  }

  // ---------- recording ----------
  const rec = useRecorder((blob, mime, secs) => {
    // Recording stopped: transcribe whatever audio is left, then save the transcript.
    if (slicer.current?.length) enqueue(slicer.current.take({ force: true }));
    slicer.current = null;
    setPreview(null);
    onSaveRef.current({ kind: saveAs === 'audio' ? 'audio' : 'video', source: 'Meeting recording', blob, mime, duration: secs });
    finishing.current = true;
    setPhase('finishing');
    pump();
  });

  useEffect(() => {
    paused.current = rec.status === 'paused';
  }, [rec.status]);

  // Every half second, cut a slice once enough audio has piled up.
  useEffect(() => {
    if (rec.status === 'idle') return;
    const id = setInterval(() => {
      const s = slicer.current;
      if (s && s.seconds >= cfg.current.chunkSec) {
        enqueue(s.take());
        pump();
      } else updateLag();
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.status]);

  useEffect(() => {
    if (video.current) video.current.srcObject = preview;
  }, [preview]);

  useEffect(() => {
    const el = listRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight;
  }, [lines]);

  useEffect(() => () => worker.current?.terminate(), []);

  // ---------- floating captions (Document Picture-in-Picture, always on top) ----------
  useEffect(() => {
    setPipSupported(true); // Document PiP in Chrome/Edge; a plain popup window elsewhere
    setPipOnTop('documentPictureInPicture' in window);
    return () => pipWin.current?.close();
  }, []);

  async function openPip(compact = false) {
    if (pipWin.current) return pipWin.current;
    let w;
    const size = compact ? MINI_SIZE : FULL_SIZE;
    setPipCompact(compact);
    if ('documentPictureInPicture' in window) {
      w = await window.documentPictureInPicture.requestWindow(size);
    } else {
      // Fallback: a small separate window (not always-on-top in this browser).
      w = window.open('', 'prosox-captions', `popup,width=${size.width},height=${size.height + 20}`);
      if (!w) throw new Error('Popup was blocked — allow popups for this site.');
      w.document.body.innerHTML = '';
      w.document.head.innerHTML = '';
    }
    w.document.title = 'Live captions — Prosox Studio';
    const style = w.document.createElement('style');
    style.textContent = CAPTION_CSS;
    w.document.head.append(style);
    const host = w.document.createElement('div');
    w.document.body.append(host);
    pipRoot.current = createRoot(host);
    pipWin.current = w;
    const onClose = () => {
      pipAuto.current = false;
      const root = pipRoot.current;
      pipRoot.current = null;
      pipWin.current = null;
      setPipOpen(false);
      setTimeout(() => root?.unmount(), 0);
    };
    w.addEventListener('pagehide', onClose);
    w.addEventListener('beforeunload', onClose);
    setPipOpen(true);
    return w;
  }

  function togglePip() {
    if (pipWin.current) pipWin.current.close();
    else openPip().catch((e) => setError(`Could not open floating captions: ${e.message || e}`));
  }

  // ---------- demo: try the floating window without a real meeting ----------
  const [demoOn, setDemoOn] = useState(false);
  const [demoElapsed, setDemoElapsed] = useState(0);
  const [demoLines, setDemoLines] = useState([]);
  const [demoWorking, setDemoWorking] = useState(false);

  useEffect(() => {
    if (!demoOn) return;
    const id = setInterval(() => setDemoElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [demoOn]);

  useEffect(() => {
    if (!demoOn || demoElapsed === 0) return;
    if (demoElapsed % 3 === 2) setDemoWorking(true);
    if (demoElapsed % 3 === 0) {
      setDemoWorking(false);
      setDemoLines((ls) => {
        const text = DEMO_SCRIPT[ls.length % DEMO_SCRIPT.length];
        return [...ls, { id: `demo-${ls.length}`, t: Math.max(0, demoElapsed - 3), text }];
      });
    }
  }, [demoOn, demoElapsed]);

  // Closing the floating window ends the demo.
  useEffect(() => {
    if (!pipOpen && demoOn) setDemoOn(false);
  }, [pipOpen, demoOn]);

  async function toggleDemo() {
    if (demoOn) {
      setDemoOn(false);
      pipWin.current?.close();
      return;
    }
    setError('');
    setDemoElapsed(0);
    setDemoLines([]);
    setDemoWorking(false);
    try {
      await openPip(false);
      setDemoOn(true);
    } catch (e) {
      setError(`Could not open the floating window: ${e.message || e}`);
    }
  }

  useEffect(() => {
    pipRoot.current?.render(
      <FloatingCaptions
        lines={demoOn ? demoLines : lines}
        working={demoOn ? demoWorking : working}
        lag={demoOn ? 3 : lag}
        phase={demoOn ? 'live' : phase}
        status={demoOn ? 'recording' : rec.status}
        elapsed={demoOn ? demoElapsed : rec.elapsed}
        fontSize={fontSize}
        onFont={(d) => setFontSize((f) => Math.min(40, Math.max(14, f + d)))}
        onStop={demoOn ? toggleDemo : rec.stop}
        compact={pipCompact}
        onToggleCompact={toggleCompact}
      />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipOpen, pipCompact, lines, working, lag, phase, rec.status, rec.elapsed, rec.stop, fontSize, demoOn, demoLines, demoWorking, demoElapsed]);

  function toggleCompact() {
    const w = pipWin.current;
    const next = !pipCompactRef.current;
    setPipCompact(next);
    pipAuto.current = false; // the user is using it now — don't auto-close it
    const { width, height } = next ? MINI_SIZE : FULL_SIZE;
    try {
      w?.resizeTo(width, height + (w.outerHeight - w.innerHeight));
    } catch {
      /* some browsers refuse resizing; the layout still adapts */
    }
  }

  // ---------- pop out automatically when you leave the tab ----------
  const recording = rec.status !== 'idle';
  useEffect(() => {
    if (!recording) return;
    const ms = navigator.mediaSession;
    // Chrome/Edge: lets the browser open our PiP window when you switch away from this tab.
    try {
      ms?.setActionHandler('enterpictureinpicture', async () => {
        if (pipWin.current) return;
        await openPip(true);
        pipAuto.current = true;
      });
    } catch {
      /* not supported in this browser */
    }

    let timer;
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.hidden) {
        // Give auto-PiP a moment; if no floating icon appeared, fall back to a Windows notification.
        timer = setTimeout(() => {
          if (!pipWin.current && document.hidden) showRecordingNotification(linesRef.current);
        }, 1200);
      } else {
        recordingNote.current?.close();
        // Like Google Meet: an auto-opened mini window goes away when you come back.
        if (pipAuto.current) pipWin.current?.close();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        ms?.setActionHandler('enterpictureinpicture', null);
      } catch {}
      recordingNote.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  async function showRecordingNotification(currentLines) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const last = currentLines[currentLines.length - 1];
    const n = new Notification('Prosox Studio is recording', {
      body: last ? `“${last.text}”
Click to open live captions.` : 'Live transcript is running. Click to open captions.',
      icon: await notificationIcon(),
      tag: 'media-studio-recording',
      silent: true,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    recordingNote.current = n;
  }

  async function start() {
    setError('');
    setWarn('');
    let display, mic;
    let openedPip = false;
    // Ask once for notifications (used as a fallback when the floating icon can't pop up).
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    try {
      // Open the captions window first, while this click still counts as a user gesture.
      if (autoPip && pipSupported && !pipWin.current) {
        openedPip = await openPip().then(() => true, () => false);
      }
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include',
      });
      if (useMic) {
        mic = await navigator.mediaDevices
          .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
          .catch(() => null);
      }
      const meetingAudio = display.getAudioTracks().length > 0;
      if (!meetingAudio && !mic) {
        stopStream(display);
        if (openedPip) pipWin.current?.close();
        setError('No audio to transcribe. In the share dialog pick the meeting tab and turn on “Share tab audio” (or “Share system audio” for the whole screen).');
        return;
      }
      if (!meetingAudio) setWarn('Meeting audio was not shared — only your microphone is being transcribed. Next time turn on “Share tab audio”.');
      else if (useMic && !mic) setWarn('Microphone unavailable — only the meeting audio is being transcribed.');

      const { ctx, track } = await startLiveCapture([display, mic], (pcm) => {
        if (!paused.current) slicer.current?.push(pcm);
      });
      slicer.current = new PcmSlicer(ctx.sampleRate);
      queue.current = [];
      busy.current = null;
      finishing.current = false;
      linesRef.current = [];
      setLines([]);

      const w = getWorker();
      ready.current = loadedModel.current === model;
      if (!ready.current) {
        setModelPct(0);
        setPhase('loading');
        w.postMessage({ type: 'load', model });
      } else setPhase('live');

      const out = new MediaStream([...(saveAs === 'video' ? display.getVideoTracks() : []), track]);
      setPreview(display);
      rec.start(out, saveAs === 'video' ? 'video' : 'audio', { streams: [display, mic].filter(Boolean), ctx });
      // Stopping the share from the browser bar ends the meeting recording too.
      display.getVideoTracks()[0]?.addEventListener('ended', () => rec.stop());
    } catch (e) {
      stopStream(display);
      stopStream(mic);
      if (openedPip) pipWin.current?.close();
      if (e.name !== 'NotAllowedError') setError(e.message || String(e));
    }
  }

  const text = asText(lines);
  const live = rec.status !== 'idle';

  return (
    <section className="panel">
      <PanelHeader icon="meeting" title="Meeting mode">
        Record a Zoom, Google Meet or Teams call and watch the transcript appear while the meeting is still going.
      </PanelHeader>

      <div className="meeting-grid">
        <div className="stage">
          {preview ? (
            <>
              <video ref={video} autoPlay playsInline muted />
              <span className="rec-badge">{rec.status === 'paused' ? 'PAUSED' : 'REC'}</span>
            </>
          ) : (
            <Empty icon="meeting">Share your meeting tab to begin</Empty>
          )}
        </div>

        <div className="live-box">
          <div className="live-head">
            {phase === 'loading' && <span className="pill">Loading speech model… {modelPct}%</span>}
            {phase === 'live' && rec.status === 'recording' && <span className="pill live">LIVE</span>}
            {phase === 'live' && rec.status === 'paused' && <span className="pill">Paused</span>}
            {phase === 'finishing' && <span className="pill">Finishing transcript…</span>}
            {phase === 'idle' && <span className="pill">Live transcript</span>}
            {(live || phase === 'finishing') && (
              <span className="muted">{working ? 'Transcribing…' : 'Listening…'} · ~{Math.round(lag)}s behind</span>
            )}
          </div>
          <ol className="live-lines" ref={listRef}>
            {!lines.length && (
              <li className="live-empty">{live ? 'Words will appear here a few seconds after people speak…' : 'Nothing yet.'}</li>
            )}
            {lines.map((l) => (
              <li key={l.id}>
                <code>{formatTime(l.t)}</code>
                <span>{l.text}</span>
              </li>
            ))}
            {working && <li className="typing"><span /><span /><span /></li>}
          </ol>
          <div className="controls-row">
            <button
              className="btn small"
              disabled={!text}
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
              }}
            >
              <Glyph name="copy" size={16} /> {copied ? 'Copied' : 'Copy'}
            </button>
            <button className="btn small" disabled={!text} onClick={() => downloadText(text, 'meeting-transcript.txt')}>
              <Glyph name="download" size={16} /> Download .txt
            </button>
            <span className="muted">{text ? `${text.split(/\s+/).length - lines.length} words` : ''}</span>
            {pipSupported && (
              <button className={`btn small ${pipOpen ? '' : 'primary'} push-right`} onClick={togglePip}>
                <Glyph name="pip" size={16} /> {pipOpen ? 'Close floating captions' : 'Floating captions'}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="options">
        <label>
          Model
          <select value={model} onChange={(e) => setModel(e.target.value)} disabled={live}>
            {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <label>
          Language
          <select value={lang} onChange={(e) => setLang(e.target.value)} disabled={live}>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>
          Update every
          <select value={chunkSec} onChange={(e) => setChunkSec(Number(e.target.value))} disabled={live}>
            <option value={4}>~4 s (faster, less accurate)</option>
            <option value={6}>~6 s (balanced)</option>
            <option value={10}>~10 s (most accurate)</option>
          </select>
        </label>
        <div className="segmented">
          <button className={saveAs === 'video' ? 'on' : ''} onClick={() => setSaveAs('video')} disabled={live}>Save video</button>
          <button className={saveAs === 'audio' ? 'on' : ''} onClick={() => setSaveAs('audio')} disabled={live}>Audio only</button>
        </div>
        <label className="check">
          <input type="checkbox" checked={useMic} onChange={(e) => setUseMic(e.target.checked)} disabled={live} /> Include my microphone
        </label>
        {pipSupported && (
          <label className="check">
            <input type="checkbox" checked={autoPip} onChange={(e) => setAutoPip(e.target.checked)} disabled={live} /> Pop out captions on start
            {!pipOnTop && <span className="muted">(stays on top only in Chrome/Edge)</span>}
          </label>
        )}
      </div>

      <div className="controls-row">
        <RecordControls rec={rec} onStart={start} startLabel="Start meeting recording" disabled={phase === 'finishing' || demoOn} />
        {pipSupported && rec.status === 'idle' && (
          <button className={`btn ${demoOn ? 'danger' : ''}`} onClick={toggleDemo}>
            <Glyph name={demoOn ? 'stop' : 'pip'} /> {demoOn ? 'Stop test' : 'Test floating window'}
          </button>
        )}
        {demoOn && (
          <span className="muted">
            Sample captions are playing. Drag the window over another app, try ▁ Mini / ⤢, A− / A+ and ■ Stop.
          </span>
        )}
      </div>
      {warn && <p className="warn">{warn}</p>}
      {error && <p className="error">{error}</p>}
      <p className="hint">
        Browser meeting (Meet, Zoom web, Teams web): pick its <b>tab</b> and turn on “Share tab audio”. Desktop Zoom/Teams app:
        pick <b>Entire screen</b> and turn on “Share system audio” — works for Discord, Messenger, Viber and any other call app.
        Floating captions stay on top of every window, even full-screen calls. Switch to another tab while recording and a
        small floating icon pops up by itself (or a Windows notification, if the browser can’t). Let everyone know you’re recording.
      </p>
    </section>
  );
}
