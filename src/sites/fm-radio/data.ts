import prepared from '../../generated/fm-radio.json' with { type: 'json' };
import { dialArc } from './components/Tuner/dialMotion';
import { pad } from './types';

const bankNames = ['正篇', 'DLC'] as const;

// The five-step example labels every notch. Longer puzzles use a wider stride.
export function makeDialMarks(total: number, dialStride: number) {
  const divisions = total <= 12 ? 5 : total <= 24 ? 3 : 2;
  return Array.from({ length: total * divisions + 1 }, (_, tick) => {
    const angle = dialArc * (tick / (total * divisions) - 0.5);
    const value = tick / divisions;
    const major = value === total || (value % dialStride === 0 && total - value >= total / 10);
    return {
      value: tick % divisions === 0 ? value : null,
      major,
      transform: `rotate(${angle})`,
      upright: major ? `rotate(${-angle},0,-103)` : undefined,
    };
  });
}

// All stations with the same number of steps share a single ruler and dial.
// Expand coordinates in memory so repeated SVG transforms stay out of the download.
function makeScale(total: number) {
  const dialStride = total <= 12 ? 2 : total <= 19 ? 3 : total <= 35 ? 5 : 10;
  const rulerStride = total <= 9 ? 1 : total <= 18 ? 2 : total <= 35 ? 5 : 10;
  const dial = makeDialMarks(total, dialStride);
  const ticks = Array.from({ length: total + 1 }, (_, value) => ({
    position: { left: (100 * value) / total + '%' },
    label: pad(value),
    major: value === total || (value % rulerStride === 0 && total - value >= rulerStride * 0.7),
  }));
  return { dial, ticks };
}

const scales = new Map<number, ReturnType<typeof makeScale>>();

export const puzzles = prepared.map(({ spectrum, letter, answers, aliases, ...puzzle }) => {
  const { total, bars, density } = spectrum;
  let scale = scales.get(total);
  if (!scale) {
    scale = makeScale(total);
    scales.set(total, scale);
  }
  // Step zero points at the first band. Later steps point at the last revealed cell.
  const frequencyAt = [spectrum.bands[0].frequency];
  const frequencies = new Map<string, number>();
  const bands = spectrum.bands.map(({ runs, ...band }) => {
    const { frequency, offset } = band;
    const cells = runs.map((text, i) => {
      const index = offset + i;
      const [ch] = text;
      frequencies.set(ch, frequency);
      frequencyAt.push(frequency);
      return {
        index,
        text,
        narrow: /^[\x21-\x7e]/.test(text),
        transform: `translate(${index * bars} 0)`,
        animation: { animationDelay: (220 * index) / total + 'ms' },
      };
    });
    return {
      ...band,
      cells,
      count: cells.length,
      divider: offset ? `M${offset * bars} -24V24` : undefined,
      longNumber: frequency >= 40 && cells.every((cell) => cell.narrow),
      picker: {
        flexGrow: cells.length,
        '--from': scale.ticks[offset].position.left,
        '--span': scale.ticks[cells.length].position.left,
      },
    };
  });

  let length = 0;
  const parts = letter.parts.map((text) => {
    const chars = Array.from(text);
    const pivot = letter.mirror && text.startsWith('“') ? chars.indexOf('”') / 2 : -1;
    return chars.map((ch, i) => ({
      ch,
      index: length++,
      pivot: i === pivot,
      frequency: frequencies.get(ch),
    }));
  });

  return {
    ...puzzle,
    bank: bankNames[puzzle.dlc ? 1 : 0],
    label: pad(puzzle.number),
    answers,
    accepted: answers.concat(aliases),
    wideAnswer: answers.some((answer) => answer.length > 4),
    spectrum: { total, density, bands, scale, frequencyAt, width: total * bars },
    letter: { format: letter.format, parts, length },
  };
});

export const programme = bankNames.map((name) => ({
  name,
  puzzles: puzzles.filter((puzzle) => puzzle.bank === name),
}));
export const stationIds = puzzles.map(({ id }) => id);
export const mainIds = programme[0].puzzles.map(({ id }) => id);
export const authors = [...new Set(puzzles.map(({ author }) => author))].sort((a, b) =>
  a.localeCompare(b, 'zh-CN'),
);
