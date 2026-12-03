'use client';
import { useEffect, useRef } from 'react';

/** Live waveform of a MediaStream's audio. */
export default function LevelMeter({ stream, height = 90 }) {
  const canvas = useRef(null);

  useEffect(() => {
    if (!stream || !stream.getAudioTracks().length) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let raf;
    const draw = () => {
      const c = canvas.current;
      if (!c) return;
      const g = c.getContext('2d');
      const w = (c.width = c.clientWidth * devicePixelRatio);
      const h = (c.height = height * devicePixelRatio);
      analyser.getByteTimeDomainData(data);
      g.clearRect(0, 0, w, h);
      g.lineWidth = 2 * devicePixelRatio;
      g.strokeStyle = getComputedStyle(c).color;
      g.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = (i / (data.length - 1)) * w;
        const y = (data[i] / 255) * h;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      ctx.close();
    };
  }, [stream, height]);

  return <canvas ref={canvas} className="meter" style={{ height }} />;
}
