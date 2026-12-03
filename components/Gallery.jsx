'use client';
import { downloadBlob, formatTime } from '../lib/media';
import Icon, { Glyph, KIND_ICON } from './Icons';

function size(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const iconFor = (it) =>
  it.source.startsWith('Meeting') ? 'meeting' : it.source === 'Screen recording' ? 'screen' : KIND_ICON[it.kind];

export default function Gallery({ items, onRemove, onTranscribe, onOcr }) {
  return (
    <aside className="gallery">
      <h3><Icon name="library" size={22} /> Library <span className="count">{items.length}</span></h3>
      {!items.length && (
        <div className="gallery-empty">
          <span className="float"><Icon name="library" size={56} /></span>
          Your recordings and screenshots will show up here.
        </div>
      )}
      <ul>
        {items.map((it) => (
          <li key={it.id} className="card">
            <div className="thumb">
              {it.kind === 'image' && <img src={it.url} alt={it.name} />}
              {it.kind === 'video' && <video src={it.url} controls preload="metadata" />}
              {it.kind === 'audio' && <audio src={it.url} controls />}
              {it.kind === 'text' && <pre className="snippet">{it.text}</pre>}
            </div>
            <div className="meta">
              <Icon name={iconFor(it)} size={26} />
              <div>
                <strong>{it.source}</strong>
                <span className="muted">
                  {new Date(it.createdAt).toLocaleTimeString()} · {size(it.blob.size)}
                  {it.duration ? ` · ${formatTime(it.duration)}` : ''}
                </span>
              </div>
            </div>
            <div className="actions">
              <button className="btn small" onClick={() => downloadBlob(it.blob, it.name)}>
                <Glyph name="download" size={16} /> Save
              </button>
              {it.kind === 'text' ? null : it.kind === 'image' ? (
                <button className="btn small" onClick={() => onOcr(it)}><Glyph name="sparkle" size={16} /> Extract text</button>
              ) : (
                <button className="btn small" onClick={() => onTranscribe(it)}><Glyph name="sparkle" size={16} /> Transcribe</button>
              )}
              <button className="btn small ghost icon-only" onClick={() => onRemove(it.id)} aria-label="Delete" title="Delete">
                <Glyph name="trash" size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
