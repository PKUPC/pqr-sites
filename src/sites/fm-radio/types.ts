import type { puzzles } from './data';

export type RadioPuzzle = (typeof puzzles)[number];
export type Spectrum = RadioPuzzle['spectrum'];
export type Cell = Spectrum['bands'][number]['cells'][number];

export const pad = (value: number) => String(value).padStart(2, '0');

export function visibleRun(cell: Cell, step: number) {
  return cell.index < step ? cell.text : undefined;
}

export interface TuningInput {
  step: number;
  dialTarget: number | null;
  onTune: (level: number) => void;
  disabled: boolean;
}

export interface TuningControls extends TuningInput {
  spectrum: Spectrum;
  furthest: number | null;
  solved: boolean;
}

export type ScreenSample = 'open' | 'decode' | 'letter';
