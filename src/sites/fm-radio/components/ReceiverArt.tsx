import type { CSSProperties } from 'react';

// Each column follows the same beat on both sides of the receiver.
const levels = [2, 4, 6, 9, 6, 3, 5, 8, 11, 7, 5, 3, 4, 2];

function Signal() {
  return (
    <g className="end-signal">
      {levels.map((level, i) => (
        <path
          key={i}
          d={`M${3 + i * 3} ${46 - level}v${level * 2}`}
          strokeWidth="1.6"
          stroke="currentColor"
          strokeLinecap="round"
          style={{ '--i': i } as CSSProperties}
        />
      ))}
    </g>
  );
}

// A miniature of the FM-06, drawn on the same grid as its illuminated dial.
export function ReceiverArt({ playing }: { playing: boolean }) {
  return (
    <div
      className="completion-art"
      data-playing={playing || undefined}
      role="img"
      aria-label="FM-06 收音机，两侧的音波与天线信号相呼应"
    >
      <svg viewBox="0 0 208 80" fill="none" aria-hidden="true">
        <defs>
          <pattern id="fm-perforations" width="3" height="3" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r=".86" fill="var(--art-metal)" />
          </pattern>
          <linearGradient id="fm-face" x2=".35" y2="1">
            <stop stopColor="var(--art-lit)" />
            <stop offset="1" stopColor="var(--art-metal)" />
          </linearGradient>
          <path id="fm-star" d="M0-4 1-1 4 0 1 1 0 4-1 1-4 0-1-1Z" />
        </defs>
        <Signal />
        <g transform="translate(208 0) scale(-1 1)">
          <Signal />
        </g>
        <g fill="currentColor" className="end-stars">
          <use href="#fm-star" x="31" y="22" />
          <use href="#fm-star" transform="translate(49 12) scale(.5)" />
          <use href="#fm-star" transform="translate(174 64) scale(.65)" />
          <use href="#fm-star" transform="translate(183 18) scale(.85)" />
          <use href="#fm-star" transform="translate(41 62) scale(.55)" />
        </g>
        <g stroke="var(--art-edge)" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M119 23 152 5" strokeWidth="3.3" />
          <path d="M119 23 152 5" stroke="var(--art-lit)" strokeWidth="1.5" />
          <circle cx="152" cy="5" r="2.1" fill="var(--art-accent)" strokeWidth=".9" />
          <g className="end-air" stroke="currentColor" strokeLinecap="round">
            <path d="M157 4a5 5 0 0 1-2 5.4" />
            <path d="M161 3a9.5 9.5 0 0 1-4 10" />
            <path d="M165 2a14 14 0 0 1-6 14" />
          </g>
          <path d="M86 24V14q0-3 3-3h30q3 0 3 3v10h-4v-9H90v9Z" fill="var(--art-shadow)" />
          <path d="M64 23v-5h12v5Z" fill="var(--art-accent)" />
          <path d="M136 24v-5h8v5m2 0v-5h5v5" fill="var(--art-shadow)" />
          <rect x="61" y="70" width="13" height="6" rx="1.8" fill="var(--art-shadow)" />
          <rect x="134" y="70" width="13" height="6" rx="1.8" fill="var(--art-shadow)" />
          <rect x="50" y="23" width="108" height="50" rx="7" fill="var(--art-shadow)" />
          <rect x="50" y="21" width="108" height="49" rx="7" fill="url(#fm-face)" />
          <path d="M56 24h96" stroke="var(--art-lit)" strokeLinecap="round" />
          <circle cx="76" cy="45.5" r="19" fill="var(--art-shadow)" strokeWidth=".85" />
          <circle cx="76" cy="45.5" r="16.7" fill="var(--art-dark)" />
          <circle cx="76" cy="45.5" r="15.6" fill="url(#fm-perforations)" stroke="none" />
          <rect x="100" y="28" width="51" height="19" rx="2" fill="var(--art-dark)" />
        </g>
        <g stroke="var(--art-led)" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="square">
          <path d="M106 38v-7h5m-5 3.5h3.4M115 38v-7l3 4 3-4v7M125 35h2M131 31h5v7h-5zm14 0h-5v7h5v-3.5h-5" />
          <path d="M105 42h41" opacity=".55" strokeWidth=".5" />
          {Array.from({ length: 21 }, (_, i) => (
            <path key={i} d={`M${105.5 + 2 * i} 42v${i % 5 === 0 ? 2 : 1}`} strokeWidth=".65" />
          ))}
          <path d="M132 40v4" stroke="var(--art-accent)" />
        </g>
        <g stroke="var(--art-edge)" strokeLinejoin="round">
          <path d="M101 59h29v5h-29Z" fill="var(--art-lit)" />
          <path d="M108 59v5m7-5v5m7-5v5" />
          <path d="M122 59h8v5h-8z" fill="var(--art-accent)" />
          <circle cx="143" cy="57.5" r="8.6" fill="var(--art-shadow)" />
          <circle cx="143" cy="57.5" r="7" fill="var(--art-dark)" />
          <path d="m144 55 1.3-3" strokeWidth="1.8" stroke="var(--art-accent)" />
        </g>
        <path d="M101 55l2-4h3l-2 4zm5 0 2-4h3l-2 4zm5 0 2-4h3l-2 4z" fill="var(--art-accent)" />
        <circle cx="128" cy="53" r="1.65" fill="var(--art-edge)" />
        <circle cx="128" cy="53" r="1.1" fill="var(--art-status)" />
      </svg>
    </div>
  );
}
