import { useMemo } from 'react';
import type { ProgressOptions } from '../../hooks/useProgress';
import { mainIds, puzzles, stationIds } from './data';
import type { Readings } from './reception';
import { pad, type ScreenSample } from './types';

export type CompletionMode = 'auto' | 'manual' | 'off';

// A preview always supplies its own readings, even when all of them are blank.
type Saved = { mode: 'saved' };
export type RadioProgressOptions =
  Saved | (Exclude<ProgressOptions, Saved> & { readings: Readings });

export interface RadioView {
  name?: string;
  progress: RadioProgressOptions;
  completion: CompletionMode;
  sample?: ScreenSample;
  stationMeter?: StationMeter;
}

export type StationMeter = (station: number, total: number) => { text: string; label: string };

// Include zero, partial and full reveals in the sample completion chart.
const previewSteps = [
  0, 4, 3, 11, 9, 1, 6, 7, 13, 0, 3, 6, 5, 11, 12, 7, 4, 15, 8, 9, 2, 0, 31, 4, 14,
];

function previewReadings(solvedIds: readonly number[] = []): Readings {
  const solved = new Set(solvedIds);
  return Object.fromEntries(
    puzzles.map(({ id, spectrum }, i) => [
      id,
      solved.has(id) ? Math.min(spectrum.total, previewSteps[i] ?? 0) : null,
    ]),
  );
}

export function readRadioView(params: URLSearchParams): RadioView {
  const mode = params.get('preview');
  const stage = params.get('stage');
  // Only a URL without a preview parameter may access the player's saved progress.
  if (mode === null) return { progress: { mode: 'saved' }, completion: 'auto' };

  if (mode === 'letter') {
    const name = '原题面预览';
    return {
      name,
      progress: { mode: 'readonly', initialSolvedIds: stationIds, readings: previewReadings() },
      completion: 'off',
      stationMeter: (station, total) => ({
        label: name,
        text: station ? `${pad(station)}/${total}` : `${total} 题`,
      }),
    };
  }
  if (mode === 'presets' || mode === 'completion') {
    const main = stage === 'main';
    const initialSolvedIds = main ? mainIds : stationIds;
    return {
      name: mode === 'presets' ? '选台区预览' : main ? '正篇通关预览' : '通关效果预览',
      progress: {
        mode: main ? 'practice' : 'readonly',
        initialSolvedIds,
        readings: previewReadings(initialSolvedIds),
      },
      completion: mode === 'presets' ? 'manual' : 'auto',
    };
  }

  return {
    name: '屏幕预览',
    progress: { mode: 'practice', initialSolvedIds: [], readings: previewReadings() },
    completion: 'off',
    sample: mode === 'screen' && (stage === 'decode' || stage === 'letter') ? stage : undefined,
  };
}

export function useRadioView() {
  return useMemo(() => readRadioView(new URLSearchParams(location.search)), []);
}
