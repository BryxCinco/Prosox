'use client';
import Icon from './Icons';

/** Panel title with a big icon that pops in, like a Windows app header. */
export function PanelHeader({ icon, title, children }) {
  return (
    <header className="panel-head">
      <span className="hero-icon" key={icon}>
        <Icon name={icon} size={44} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </header>
  );
}

/** Empty-stage placeholder with a gently floating icon. */
export function Empty({ icon, children }) {
  return (
    <div className="empty">
      <span className="float"><Icon name={icon} size={72} /></span>
      <span>{children}</span>
    </div>
  );
}

/** Windows-style notification toasts (bottom-right). */
export function Toasts({ toasts, onClose }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <div className="toast-app">
            <Icon name="logo" size={14} /> Prosox Studio
            <button className="toast-x" onClick={() => onClose(t.id)} aria-label="Dismiss">✕</button>
          </div>
          <div className="toast-body">
            <span className="toast-icon"><Icon name={t.icon} size={40} /></span>
            <div>
              <strong>{t.title}</strong>
              <span>{t.body}</span>
            </div>
          </div>
          <span className="toast-timer" />
        </div>
      ))}
    </div>
  );
}
