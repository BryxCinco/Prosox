'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pickMime, stopStream } from './media';

/**
 * Wraps MediaRecorder with pause/resume, a running timer and cleanup.
 * `start(stream, kind, cleanupStreams)` — kind is 'audio' | 'video'.
 * `onFinish(blob, mime, seconds)` is called once recording stops.
 */
export function useRecorder(onFinish) {
  const [status, setStatus] = useState('idle'); // idle | recording | paused
  const [elapsed, setElapsed] = useState(0);
  const rec = useRef(null);
  const chunks = useRef([]);
  const extra = useRef({ streams: [], ctx: null });
  const statusRef = useRef('idle');
  const elapsedRef = useRef(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (status !== 'recording') return;
    const id = setInterval(() => {
      elapsedRef.current += 0.25;
      setElapsed(elapsedRef.current);
    }, 250);
    return () => clearInterval(id);
  }, [status]);

  const set = (s) => {
    statusRef.current = s;
    setStatus(s);
  };

  const start = useCallback((stream, kind, cleanup = {}) => {
    const mime = pickMime(kind);
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    extra.current = { streams: [stream, ...(cleanup.streams || [])], ctx: cleanup.ctx || null };
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      const type = r.mimeType || mime || (kind === 'audio' ? 'audio/webm' : 'video/webm');
      const blob = new Blob(chunks.current, { type });
      extra.current.streams.forEach(stopStream);
      extra.current.ctx?.close();
      set('idle');
      const secs = elapsedRef.current;
      elapsedRef.current = 0;
      setElapsed(0);
      if (blob.size) finishRef.current?.(blob, type, secs);
    };
    // If the user ends screen sharing from the browser bar, stop recording too.
    stream.getVideoTracks().forEach((t) => t.addEventListener('ended', () => stop()));
    r.start(1000);
    rec.current = r;
    elapsedRef.current = 0;
    setElapsed(0);
    set('recording');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
  }, []);

  const pause = useCallback(() => {
    if (rec.current?.state === 'recording') {
      rec.current.pause();
      set('paused');
    }
  }, []);

  const resume = useCallback(() => {
    if (rec.current?.state === 'paused') {
      rec.current.resume();
      set('recording');
    }
  }, []);

  // Stop everything if the component unmounts mid-recording.
  useEffect(
    () => () => {
      if (rec.current && rec.current.state !== 'inactive') {
        rec.current.onstop = null;
        rec.current.stop();
      }
      extra.current.streams.forEach(stopStream);
      extra.current.ctx?.close();
    },
    []
  );

  return { status, elapsed, start, stop, pause, resume };
}
