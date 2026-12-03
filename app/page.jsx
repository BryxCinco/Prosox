'use client';
import { useCallback, useState } from 'react';
import CameraPanel from '../components/CameraPanel';
import AudioPanel from '../components/AudioPanel';
import ScreenPanel from '../components/ScreenPanel';
import ScreenshotPanel from '../components/ScreenshotPanel';
import DictationPanel from '../components/DictationPanel';
import TranscribePanel from '../components/TranscribePanel';
import OcrPanel from '../components/OcrPanel';
import MeetingPanel from '../components/MeetingPanel';
import Gallery from '../components/Gallery';
import Icon, { KIND_ICON } from '../components/Icons';
import { Toasts } from '../components/Ui';
import { extFor, stamp } from '../lib/media';

const TABS = [
  { id: 'camera', icon: 'camera', label: 'Camera', group: 'Capture' },
  { id: 'audio', icon: 'mic', label: 'Voice & audio', group: 'Capture' },
  { id: 'screen', icon: 'screen', label: 'Screen record', group: 'Capture' },
  { id: 'shot', icon: 'screenshot', label: 'Screenshot', group: 'Capture' },
  { id: 'meeting', icon: 'meeting', label: 'Meeting mode', group: 'Convert', badge: 'LIVE' },
  { id: 'dictate', icon: 'dictation', label: 'Live dictation', group: 'Convert' },
  { id: 'transcribe', icon: 'transcribe', label: 'Audio/video → text', group: 'Convert' },
  { id: 'ocr', icon: 'ocr', label: 'Image → text', group: 'Convert' },
];

export default function Studio() {
  const [tab, setTab] = useState('camera');
  const [items, setItems] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [transcribePreset, setTranscribePreset] = useState(null);
  const [ocrPreset, setOcrPreset] = useState(null);

  const closeToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback(
    (toast) => {
      const id = crypto.randomUUID();
      setToasts((t) => [...t.slice(-2), { id, ...toast }]);
      setTimeout(() => closeToast(id), 4500);
    },
    [closeToast]
  );

  const save = useCallback(
    ({ kind, source, blob, mime, duration, text }) => {
      const item = {
        id: crypto.randomUUID(),
        kind,
        source,
        blob,
        mime,
        duration,
        text,
        url: URL.createObjectURL(blob),
        name: `${source.toLowerCase().replace(/\s+/g, '-')}-${stamp()}.${extFor(mime)}`,
        createdAt: Date.now(),
      };
      setItems((list) => [item, ...list]);
      notify({
        icon: source.startsWith('Meeting') ? 'meeting' : source === 'Screen recording' ? 'screen' : KIND_ICON[kind],
        title: `${source} saved`,
        body: 'Added to your Library — download, transcribe or extract text.',
      });
      return item;
    },
    [notify]
  );

  const remove = (id) =>
    setItems((list) => {
      const it = list.find((i) => i.id === id);
      if (it) URL.revokeObjectURL(it.url);
      return list.filter((i) => i.id !== id);
    });

  const transcribe = (item) => {
    setTranscribePreset({ ...item });
    setTab('transcribe');
  };
  const ocr = (item) => {
    setOcrPreset({ ...item });
    setTab('ocr');
  };

  return (
    <div className="window">
      <div className="mica" aria-hidden="true"><span /><span /><span /></div>

      <div className="titlebar">
        <Icon name="logo" size={18} />
        <span className="titlebar-name"><b>PROSOX</b> Studio</span>
        <span className="titlebar-sub">Record · Capture · Convert</span>
      </div>

      <div className="app">
        <nav className="nav">
          {['Capture', 'Convert'].map((g) => (
            <div key={g} className="nav-group">
              <div className="nav-label">{g}</div>
              {TABS.filter((t) => t.group === g).map((t) => (
                <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                  <span className="nav-icon"><Icon name={t.icon} size={22} /></span>
                  <span className="nav-text">{t.label}</span>
                  {t.badge && <span className="nav-badge">{t.badge}</span>}
                </button>
              ))}
            </div>
          ))}
          <p className="nav-foot">Everything stays in your browser. Download anything you want to keep.</p>
        </nav>

        <main className="main">
          {/* Panels stay mounted so a recording keeps going if you switch tabs. */}
          <div hidden={tab !== 'camera'}><CameraPanel onSave={save} /></div>
          <div hidden={tab !== 'audio'}><AudioPanel onSave={save} /></div>
          <div hidden={tab !== 'screen'}><ScreenPanel onSave={save} /></div>
          <div hidden={tab !== 'shot'}><ScreenshotPanel onSave={save} onOcr={ocr} /></div>
          <div hidden={tab !== 'meeting'}><MeetingPanel onSave={save} /></div>
        <div hidden={tab !== 'dictate'}><DictationPanel /></div>
          <div hidden={tab !== 'transcribe'}><TranscribePanel items={items} preset={transcribePreset} onDone={notify} /></div>
          <div hidden={tab !== 'ocr'}><OcrPanel items={items} preset={ocrPreset} onDone={notify} /></div>
        </main>

        <Gallery items={items} onRemove={remove} onTranscribe={transcribe} onOcr={ocr} />
      </div>

      <Toasts toasts={toasts} onClose={closeToast} />
    </div>
  );
}
