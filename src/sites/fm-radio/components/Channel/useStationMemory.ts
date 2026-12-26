import { useRef, useState } from 'react';
import type { AnswerResult } from '../../../../components/PuzzleCard/useAnswer';
import { readResume, type RadioReport, type Readings } from '../../reception';
import type { ScreenSample } from '../../types';

export interface StationMemory {
  level: number;
  peak: number | null;
  draft?: string;
  letter: 'unread' | 'open' | 'closed';
  feedback: AnswerResult | null;
  retry: boolean;
}

interface StationDefaults {
  channels: RadioReport['channels'];
  readings: Readings;
  preview: boolean;
  sample?: ScreenSample;
}

// Only the selected channel is mounted. Capture drafts once, before another tab
// can update storage, then save the active channel only when leaving it.
export function useStationMemory({ channels, readings, preview, sample }: StationDefaults) {
  const snapshot = useRef<StationMemory>(null);
  const [stations, setStations] = useState(() => {
    const initial: Record<number, StationMemory> = {};
    for (const {
      puzzle: { id, spectrum },
      solved,
    } of channels) {
      const resume = preview ? undefined : readResume(id, spectrum.total);
      const done = solved || sample === 'letter';
      const level = sample ? Math.round(spectrum.total * 0.55) : (resume?.level ?? 0);
      initial[id] = {
        level,
        peak: !done && level ? Math.max(level, readings[id] ?? 0) : readings[id],
        draft: done ? undefined : resume?.draft,
        letter: done ? 'open' : 'unread',
        feedback: null,
        retry: false,
      };
    }
    return initial;
  });

  function remember(id: number) {
    const last = snapshot.current;
    if (last) setStations((previous) => ({ ...previous, [id]: last }));
  }

  // The mounted channel owns its live reading until the next station change.
  const showDialHint = channels.every(
    ({ puzzle, solved }) => !solved && stations[puzzle.id].peak === null,
  );
  return { snapshot, stations, remember, showDialHint };
}
