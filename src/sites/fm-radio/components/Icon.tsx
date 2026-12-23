const strokes = {
  side: 'M3 4h18v16H3zM15 4v16M6 8h6m-6 4h6',
  bottom: 'M3 4h18v16H3zM3 14h18M7 17h2m3 0h2m3 0h1',
  rules: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  back: 'M20 12H4m7-7-7 7 7 7',
  transmit:
    'M12 19v-7m0-4a2 2 0 1 1 0 4 2 2 0 0 1 0-4M7.8 5.8a6 6 0 0 0 0 8.4m8.4 0a6 6 0 0 0 0-8.4M5 3a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14M9 21h6',
  wave: 'M2 12h2m2-4v8m4-13v18m4-14v10m4-8v6m4-3h-1',
  letter: 'M3 5h18v14H3ZM4 6l8 7 8-7',
  lock: 'M6 10h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  close: 'm5 5 14 14M19 5 5 19',
  check: 'm4 12 5 5L20 6',
  down: 'm6 9 6 6 6-6',
  touch:
    'M9 11V5a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v3-1a2 2 0 0 1 4 0v4c0 2-1 5-3 6H9L3 14c-1-2 1-4 3-2l3 3z',
};

export function Icon({ name, size = 20 }: { name: keyof typeof strokes; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={strokes[name]} />
    </svg>
  );
}

export function Logo() {
  return (
    <svg
      className="logo"
      aria-hidden="true"
      viewBox="0 0 39 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.8"
      strokeLinecap="round"
    >
      {[6, 15, 26, 13, 21, 11, 4].map((h, i) => (
        <path key={i} d={`M${3 + i * 5.5} ${16 - h / 2}v${h}`} />
      ))}
    </svg>
  );
}
