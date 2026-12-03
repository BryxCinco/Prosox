'use client';
import { useEffect, useRef, useState } from 'react';
import TextResult from './TextResult';
import { Glyph } from './Icons';
import { PanelHeader } from './Ui';

const LANGS = [
  ['en-US', 'English (US)'],
  ['en-PH', 'English (Philippines)'],
  ['fil-PH', 'Filipino'],
  ['es-ES', 'Spanish'],
  ['ja-JP', 'Japanese'],
];

/** Live speech-to-text from the microphone using the browser's Web Speech API. */
export default function DictationPanel() {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState('en-US');
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const recog = useRef(null);
  const want = useRef(false);

  useEffect(() => {
    setSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition));
    return () => {
      want.current = false;
      recog.current?.abort();
    };
  }, []);

  function start() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = '';
      let temp = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else temp += t;
      }
      if (finalText) setText((prev) => (prev ? `${prev.trimEnd()} ` : '') + finalText.trim());
      setInterim(temp);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      setError(e.error === 'not-allowed' ? 'Microphone permission was denied.' : `Speech error: ${e.error}`);
      want.current = false;
    };
    // Chrome stops after silence — restart while the user still wants to listen.
    r.onend = () => {
      setInterim('');
      if (want.current) r.start();
      else setListening(false);
    };
    setError('');
    want.current = true;
    recog.current = r;
    r.start();
    setListening(true);
  }

  function stop() {
    want.current = false;
    recog.current?.stop();
  }

  return (
    <section className="panel">
      <PanelHeader icon="dictation" title="Live dictation">
        Talk and watch your words appear in real time. Great for notes and quick voice-to-text.
      </PanelHeader>

      {!supported && (
        <p className="error">
          Live dictation needs Chrome or Edge. In other browsers, record a voice memo and use “Audio / video → text”.
        </p>
      )}

      <div className="options">
        <label>
          Language
          <select value={lang} onChange={(e) => setLang(e.target.value)} disabled={listening}>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="controls-row">
        {listening ? (
          <>
            <span className="timer recording"><span className="dot" /> Listening…</span>
            <button className="btn danger" onClick={stop}><Glyph name="stop" /> Stop</button>
          </>
        ) : (
          <button className="btn primary" onClick={start} disabled={!supported}><Glyph name="record" /> Start dictation</button>
        )}
        <button className="btn ghost" onClick={() => setText('')} disabled={!text}><Glyph name="clear" /> Clear</button>
      </div>
      {error && <p className="error">{error}</p>}

      {interim && <p className="interim">{interim}</p>}
      <TextResult text={text} onChange={setText} filename="dictation.txt" placeholder="Your speech will appear here…" />
      <p className="hint">Chrome sends audio to Google’s speech service for this feature. For fully offline transcription use “Audio / video → text”.</p>
    </section>
  );
}
