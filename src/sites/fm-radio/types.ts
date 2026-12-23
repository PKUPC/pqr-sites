import type { Puzzle } from '../../types/puzzle';

interface Band {
  frequency: number;
  /** 同频字按题表中的次序排列，空格只用于分组。 */
  chars: string;
}

export interface RadioPuzzle extends Puzzle {
  author: string;
  spectrum: Band[];
  /** Alternate spellings are accepted silently. The reply quotes the original answer field. */
  aliases?: string[];
  explanation: string;
  dlc?: boolean;
  symbols?: string;
}

export function acceptedAnswers({ answers, aliases = [] }: RadioPuzzle) {
  return [...[answers].flat(), ...aliases];
}

function bandCharacters({ chars }: Band) {
  return chars.match(/\S/gu) ?? [];
}

export function spectrumSize(bands: Band[]) {
  return bands.reduce((size, band) => size + bandCharacters(band).length, 0);
}

export const pad = (value: number) => String(value).padStart(2, '0');

export function tune(spectrum: Band[], step: number) {
  let total = 0;
  const bands = spectrum.map((band) => {
    const { frequency } = band;
    const chars = bandCharacters(band);
    const offset = total;
    total += chars.length;
    const visible = chars.slice(0, Math.max(0, step - offset)).map((ch) => ch.repeat(frequency));
    return { frequency, count: chars.length, offset, chars, visible };
  });
  const dense =
    bands.length >= 5 ||
    total >= 30 ||
    bands.some(({ count, frequency }) => count * frequency >= 40);
  const frequencyAt = (level: number) =>
    bands.find(({ offset, count }) => level <= offset + count)?.frequency;
  return { bands, total, step, dense, frequencyAt };
}

export type Tuning = ReturnType<typeof tune>;

export interface TuningControls {
  tuning: Tuning;
  dialTarget: number | null;
  onTune: (level: number) => void;
  disabled: boolean;
  furthest: number | null;
  solved: boolean;
}

export type ScreenSample = 'open' | 'decode' | 'letter';
