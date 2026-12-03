'use client';
import { useId } from 'react';

/*
 * Prosox Studio icon set — sharp monoline.
 * 32×32 grid, 1.75px strokes, mitred corners and square ends, drawn in currentColor
 * (white on black), with one small accent from the red/purple palette per icon.
 */
export const PALETTE = {
  plum: '#7E0080',
  violet: '#9B51B4',
  pink: '#DF6FA0',
  red: '#EF224B',
  crimson: '#C20232',
};
const P = PALETTE;

const Line = ({ children }) => (
  <g stroke="currentColor" strokeWidth="1.75" strokeLinejoin="miter" strokeLinecap="square" fill="none">
    {children}
  </g>
);

const ICONS = {
  logo: () => (
    <>
      <rect x="0.5" y="0.5" width="31" height="31" fill="#0A0A0A" stroke="#2E2E2E" />
      <path d="M25 0.5h6.5V7Z" fill={P.red} />
      <path d="M9 5v22M9 5h10l5 5v3l-5 5H9" stroke="#fff" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" fill="none" />
      <circle cx="16" cy="11.5" r="2.4" fill={P.red} />
      <path d="M15 27v-3" stroke={P.violet} strokeWidth="2.2" strokeLinecap="square" />
      <path d="M19 27v-5.5" stroke={P.pink} strokeWidth="2.2" strokeLinecap="square" />
      <path d="M23 27v-2.5" stroke={P.red} strokeWidth="2.2" strokeLinecap="square" />
    </>
  ),

  camera: () => (
    <>
      <rect x="5.5" y="12" width="3" height="3" fill={P.red} />
      <Line>
        <path d="M3 9h19v16H3Z" />
        <path d="M22 14.5 29 10v14l-7-4.5" />
        <circle cx="12.5" cy="17" r="4" />
        <path d="M8 4.5v1.5M12.5 3.5V6M17 4.5v1.5" />
      </Line>
    </>
  ),

  mic: () => (
    <>
      <path d="M16 3a5 5 0 0 1 5 5v5h-5Z" fill={P.pink} />
      <Line>
        <rect x="11" y="3" width="10" height="16" rx="5" />
        <path d="M11 10h4M11 13.5h4" />
        <path d="M6.5 14.5a9.5 9.5 0 0 0 19 0" />
        <path d="M16 24v5M11 29h10" />
      </Line>
    </>
  ),

  screen: () => (
    <>
      <circle cx="22" cy="13.5" r="3" fill={P.red} />
      <Line>
        <path d="M3 5h26v17H3Z" />
        <path d="M13 22l-1 5M19 22l1 5M9 27h14" />
        <path d="M7 10h7M7 14h4" />
        <circle cx="22" cy="13.5" r="5.5" strokeDasharray="2.6 2.2" />
      </Line>
    </>
  ),

  screenshot: () => (
    <>
      <path d="M17.5 10.5 13 17h3.2l-1.2 5.5 4.8-7h-3.3Z" fill={P.red} />
      <Line>
        <path d="M9 3v20h20" />
        <path d="M3 9h20v20" />
      </Line>
    </>
  ),

  dictation: () => (
    <>
      <g stroke={P.red} strokeWidth="1.75" strokeLinecap="square">
        <path d="M10 11v4M13 9v8M16 12v2M19 8v10M22 11v4" />
      </g>
      <Line>
        <path d="M3 4h26v17H13l-6 6v-6H3Z" />
      </Line>
    </>
  ),

  transcribe: () => (
    <>
      <g stroke={P.pink} strokeWidth="1.75" strokeLinecap="square">
        <path d="M10.5 13v3M13 11v7M15.5 13.5v2" />
      </g>
      <Line>
        <path d="M6 3h13l7 7v19H6Z" />
        <path d="M19 3v7h7" />
        <path d="M10 22h12M10 25.5h8" />
      </Line>
    </>
  ),

  ocr: () => (
    <>
      <rect x="1.5" y="15.2" width="29" height="1.7" fill={P.red} />
      <Line>
        <path d="M4 10V4h6M22 4h6v6M28 22v6h-6M10 28H4v-6" />
        <path d="M11 10h10M16 10v12" />
      </Line>
    </>
  ),

  library: () => (
    <>
      <rect x="4" y="6" width="24" height="6" fill={P.violet} />
      <Line>
        <path d="M4 6h24v6H4Z" />
        <path d="M6 12v15h20V12" />
        <path d="M13 17h6" />
      </Line>
    </>
  ),

  meeting: () => (
    <>
      <rect x="23" y="24.5" width="4" height="4" fill={P.red} />
      <Line>
        <path d="M3 4h26v17H3Z" />
        <circle cx="11" cy="10.5" r="2.5" />
        <path d="M6.5 18a4.5 4.5 0 0 1 9 0" />
        <circle cx="21" cy="10.5" r="2.5" />
        <path d="M16.5 18a4.5 4.5 0 0 1 9 0" />
        <path d="M4 25h15M4 28.5h10" />
      </Line>
    </>
  ),

  check: () => (
    <>
      <path d="M4 4h24v24H4Z" fill={P.crimson} />
      <path d="m9.5 16.5 4.5 4.5 9-10" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="square" />
    </>
  ),
};

export default function Icon({ name, size = 24, className = '' }) {
  const id = `i${useId().replace(/:/g, '')}`;
  const draw = ICONS[name];
  if (!draw) return null;
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {draw(id)}
    </svg>
  );
}

/* Button glyphs: same sharp monoline language, 24×24, currentColor. */
const S = { stroke: 'currentColor', strokeWidth: 1.8, fill: 'none', strokeLinecap: 'square', strokeLinejoin: 'miter' };
const GLYPHS = {
  record: <circle cx="12" cy="12" r="6" fill="currentColor" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" {...S} strokeWidth="2.4" />,
  play: <path d="M8 5.5v13l10.5-6.5Z" fill="currentColor" />,
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" {...S} />,
  copy: <><path d="M8.5 8.5h11v11h-11Z" {...S} /><path d="M15.5 5.5h-10v10" {...S} /></>,
  trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" {...S} />,
  sparkle: <path d="M12 3.5 13.8 10l6.7 2-6.7 2L12 20.5 10.2 14l-6.7-2 6.7-2Z" fill="currentColor" />,
  photo: <><path d="M3.5 7h4l1.5-2.5h6L16.5 7h4v12.5h-17Z" {...S} /><circle cx="12" cy="13" r="3.2" {...S} /></>,
  power: <path d="M12 3.5v8M7.2 6.6a7 7 0 1 0 9.6 0" {...S} />,
  close: <path d="m7 7 10 10M17 7 7 17" {...S} />,
  pip: <><path d="M3 5h18v14H3Z" {...S} /><rect x="11.5" y="11.5" width="7" height="5" fill="currentColor" /></>,
  clear: <path d="M4 20h16M6.5 14.5 14 7l4 4-7.5 7.5H6.5Z" {...S} />,
};

export function Glyph({ name, size = 18 }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  );
}

export const KIND_ICON = { video: 'camera', audio: 'mic', image: 'screenshot', text: 'transcribe' };
