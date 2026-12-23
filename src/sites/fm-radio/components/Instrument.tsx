import type { ReactNode } from 'react';
import { pad, type Spectrum } from '../types';
import { Icon } from './Icon';

// Long numbers keep the same ten-digit groups before and after reception.
export function digitGroups(length: number, render: (from: number, to: number) => ReactNode) {
  const size = 10;
  return Array.from({ length: Math.ceil(length / size) }, (_, i) => {
    const start = i * size;
    return <span key={start}>{render(start, start + size)}</span>;
  });
}

interface CountProps {
  solved: number;
  total: number;
  station?: number;
}
export function SolvedCount({ solved, total, station }: CountProps) {
  if (station !== undefined) return station ? `${pad(station)}/${total}` : `${total} 题`;
  return (
    <>
      <strong>{solved}</strong>
      {solved === total ? (
        <>
          题<Icon name="check" />
        </>
      ) : (
        <span> / {total}</span>
      )}
    </>
  );
}

export function Difficulty({ value }: { value: number }) {
  return (
    <span className="difficulty meter-level row">
      <span className="sr-only">难度 {value}</span>
      <span aria-hidden="true" className="difficulty-label" />
      <span className="level-pips" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} data-on={i < value || undefined} />
        ))}
      </span>
    </span>
  );
}

// The ruler sits on the same physical track as the waveform. Each major
// division labels a real tuning step, including the two end stops.
export function Graduations({ spectrum, step }: { spectrum: Spectrum; step: number }) {
  const { total, scale } = spectrum;
  return (
    <span className="graduations" aria-hidden="true">
      {scale.ticks.map(({ position, major, label }, i) => {
        const distance = Math.abs(i - step) / total;
        return (
          <span
            key={i}
            style={position}
            data-past={i <= step || undefined}
            data-major={major || undefined}
            data-cursor={i === step || undefined}
            data-close={distance < 0.055 ? 'near' : distance < 0.109 ? 'narrow' : undefined}
          >
            {(major || i === step) && <b>{label}</b>}
          </span>
        );
      })}
    </span>
  );
}
