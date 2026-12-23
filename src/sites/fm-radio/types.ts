import type { Puzzle } from '../../types/puzzle';

export interface Band {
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

export function spectrumSize(bands: Band[]) {
  return bands.reduce((size, band) => size + (band.chars.match(/\S/gu)?.length ?? 0), 0);
}

export const pad = (value: number) => String(value).padStart(2, '0');

// Attach spacing to the following character. Neither a gap nor a duplicate takes an extra step.
export function tune(spectrum: Band[], step: number) {
  let total = 0;
  const bands = spectrum.map(({ chars, frequency }) => {
    const offset = total;
    const visible: string[] = [];
    const slots = Array.from(chars.matchAll(/( *)(\S)/gu), ([, gap, char]) => {
      if (total + 1 <= step) visible.push(gap + char.repeat(frequency));
      total++;
      return { gap: gap.length, narrow: /^[\x21-\x7e]/.test(char) };
    });
    return { frequency, count: slots.length, offset, slots, visible };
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
