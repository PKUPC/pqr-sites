import { useState } from 'react';

const letters = [
  ['P', '.--.'],
  ['Q', '--.-'],
  ['R', '.-.'],
] as const;

function Landscape() {
  return (
    <svg className="night-sky" width="100%" viewBox="0 0 440 186" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1">
          <stop stopColor="#141f2b" />
          <stop offset=".42" stopColor="#524357" />
          <stop offset=".78" stopColor="#eb8449" />
          <stop offset="1" stopColor="#ffca74" />
        </linearGradient>
        <radialGradient id="afterglow">
          <stop stopColor="#ffda85" stopOpacity=".86" />
          <stop offset="1" stopColor="#fa9142" stopOpacity="0" />
        </radialGradient>
        <path id="spark" d="M0-4 Q.65-.65 4 0 Q.65.65 0 4 Q-.65.65-4 0 Q-.65-.65 0-4Z" />
      </defs>
      <path fill="url(#dusk)" d="M0 0H440V186H0z" />
      <ellipse cx="134" cy="128" rx="176" ry="98" fill="url(#afterglow)" />
      <circle cx="129" cy="119" r="26" fill="#ffe5a3" />
      <g fill="#ffedc6">
        <use href="#spark" x="36" y="66" />
        <use href="#spark" x="173" y="38" />
        <use href="#spark" x="406" y="74" />
        {Array.from({ length: 53 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 127 + 13) % 439}
            cy={(i * i * 13 + 7 * i) % 93}
            r={0.4 + (i % 3) * 0.22}
            opacity={0.35 + (i % 4) * 0.14}
          />
        ))}
      </g>
      <g className="night-stars" fill="#fff3c7">
        <use href="#spark" x="210" y="64" />
        <use href="#spark" x="235" y="49" />
        <use href="#spark" x="247" y="57" />
        <use href="#spark" x="263" y="31" />
        <use href="#spark" x="107" y="73" />
        <path
          d="m210 64 25-15 12 8 16-26"
          opacity=".48"
          fill="none"
          stroke="#ffe4a7"
          strokeWidth=".8"
        />
      </g>
      <path
        d="M0 117l44-21 32 6 27 22 36-10 21 5 28-15 20-5 23 14 29-6 41-26 46 26 41-8 52 5V186H0Z"
        fill="#a55645"
      />
      <path
        d="M0 112l32-9 27 11 30 21 20-6 36 7 48-19 26-1 21 12 87-31 24 15 44-8 45-24V186H0Z"
        fill="#653f43"
      />
      <path
        d="M0 120l24 4 31-8 42 24 53 7 57-15 24 4 21 7 70-26 40 13 78-16V186H0Z"
        fill="#3b3038"
      />
      <g stroke="#1a1d23" strokeWidth="2">
        <path d="m304 130 12-63 12 63m-18-29 13 11-18 14m17-25-13 11 18 14m-15-36 10 10h-12l10-10zm4-23V55" />
        <path d="M307 112h18M312 80h8" strokeWidth="3" />
      </g>
      <g className="night-signal" stroke="#ffd691" strokeWidth="2" strokeLinecap="round">
        <path d="M309 48q-7 7 0 14m14-14q7 7 0 14" />
        <path d="M303 42q-13 13 0 26m26-26q13 13 0 26" />
        <path d="M297 36q-19 19 0 38m38-38q19 19 0 38" />
      </g>
      <circle cx="316" cy="55" r="3.5" fill="#ff9d58" />
      <path
        d="M0 139q35-8 64 1l55 17 55-4 38-10 28 4 19-5 31-19 23-2 25 4 17 5 31-1 54-30v87H0Z"
        fill="#191d22"
      />
      <g className="night-stars" fill="#ffbf6c">
        {Array.from({ length: 44 }, (_, i) => (
          <rect
            key={i}
            width={1 + (i % 3) * 0.5}
            height="1.8"
            x={35 + ((i * 173) % 373)}
            y={155 + Math.sin(i * 19) * 5 + (i % 5) * 2}
          />
        ))}
      </g>
    </svg>
  );
}

export function SecretStation() {
  const [decoded, setDecoded] = useState<string[]>([]);
  const done = decoded.length === letters.length;
  return (
    <div className="night-program" data-complete={done || undefined}>
      <Landscape />
      <div className="night-keys">
        {letters.map(([letter, code], i) => {
          const lit = decoded.includes(letter);
          return (
            <button
              key={letter}
              aria-disabled={lit}
              aria-label={lit ? '已解码 ' + letter : '解码第 ' + (i + 1) + ' 组信号'}
              onClick={lit ? undefined : () => setDecoded([...decoded, letter])}
            >
              {lit ? (
                <strong>{letter}</strong>
              ) : (
                <span className="morse" aria-hidden="true">
                  {Array.from(code, (mark, j) => (
                    <i key={j} data-dash={mark === '-' || undefined} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="night-message" role="status">
        {done ? (
          <p>
            这里是 PQR。
            <br />
            今晚的星光，送给找到零号台的你。
          </p>
        ) : (
          <p>
            收到了三组摩斯电码。
            <br />
            点按三组信号，解开电台的呼号。
          </p>
        )}
      </div>
    </div>
  );
}
