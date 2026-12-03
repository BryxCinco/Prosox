'use client';
import { useState } from 'react';
import { downloadText } from '../lib/media';
import { Glyph } from './Icons';

export default function TextResult({ text, onChange, filename = 'text.txt', placeholder }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="result">
      <textarea value={text} onChange={(e) => onChange?.(e.target.value)} placeholder={placeholder} rows={10} />
      <div className="controls-row">
        <button
          className="btn"
          disabled={!text}
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
        >
          <Glyph name="copy" size={16} /> {copied ? 'Copied' : 'Copy'}
        </button>
        <button className="btn" disabled={!text} onClick={() => downloadText(text, filename)}><Glyph name="download" size={16} /> Download .txt</button>
        <span className="muted">{text ? `${text.trim().split(/\s+/).length} words` : ''}</span>
      </div>
    </div>
  );
}
