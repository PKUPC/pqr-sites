import { pad } from '../types';
import { Icon } from './Icon';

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
export function Graduations({ total, step }: { total: number; step: number }) {
  const stride = total <= 9 ? 1 : total <= 18 ? 2 : total <= 35 ? 5 : 10;
  return (
    <span className="graduations" aria-hidden="true">
      {Array.from({ length: total + 1 }, (_, i) => {
        const major = i === total || (i % stride === 0 && total - i >= stride * 0.7);
        const distance = Math.abs(i - step) / total;
        return (
          <span
            key={i}
            style={{ left: (100 * i) / total + '%' }}
            data-past={i <= step || undefined}
            data-major={major || undefined}
            data-cursor={i === step || undefined}
            data-close={distance < 0.055 ? 'near' : distance < 0.109 ? 'narrow' : undefined}
          >
            {(major || i === step) && <b>{pad(i)}</b>}
          </span>
        );
      })}
    </span>
  );
}
