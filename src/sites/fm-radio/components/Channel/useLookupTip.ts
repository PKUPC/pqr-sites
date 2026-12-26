import { useCallback, useRef, useState, useSyncExternalStore } from 'react';

type LookupTip =
  { phase: 'waiting' } | { phase: 'active'; station: number } | { phase: 'finished' };

function subscribeToVisibility(notify: () => void) {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
}

// The first reply owns the tip across station changes.
export function useLookupTip(current: number, covered: boolean) {
  const [tip, setTip] = useState<LookupTip>({ phase: 'waiting' });
  const remainingMs = useRef(6000);
  const hidden = useSyncExternalStore(subscribeToVisibility, () => document.hidden);
  const active = tip.phase === 'active' && tip.station === current && !covered && !hidden;

  function onRead() {
    if (tip.phase === 'waiting') setTip({ phase: 'active', station: current });
  }

  // Only the rendered hint spends time. Returning to the grid or previewing a dial
  // position removes the span without leaving the station.
  const trackTime = useCallback((node: HTMLSpanElement | null) => {
    if (!node) return;
    const start = performance.now();
    const timer = window.setTimeout(() => setTip({ phase: 'finished' }), remainingMs.current);
    return () => {
      window.clearTimeout(timer);
      remainingMs.current = Math.max(0, remainingMs.current - (performance.now() - start));
    };
  }, []);

  return { onRead, tipRef: active ? trackTime : undefined };
}
