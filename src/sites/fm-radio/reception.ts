import { decodeProgress, progressKey } from '../../lib/progress';
import { spectrumSize, type RadioPuzzle } from './types';

export const storageId = 'fm-radio';
const key = (id: number) => 'pqr:fm-radio:reception:v1:' + id;

function readReading(id: number, total: number) {
  try {
    const raw = localStorage.getItem(key(id));
    if (!raw || !/^\d+$/.test(raw)) return null;
    const n = Number(raw);
    return n <= total ? n : null;
  } catch {
    return null;
  }
}

function alreadySolved(id: number) {
  return decodeProgress(localStorage.getItem(progressKey(storageId)), [id]).solved.has(id);
}

export function saveReading(id: number, step: number, total: number, onFailure: () => void) {
  const previous = readReading(id, total);
  const next = Math.max(step, previous ?? 0);
  try {
    // Another tab may already have solved it before its storage event arrived.
    if (alreadySolved(id)) return previous;
    if (previous !== next) localStorage.setItem(key(id), String(next));
  } catch {
    onFailure();
  }
  return next;
}

// The current tuning can move backwards. Never use it to recompute a first-solve record.
const resumeKey = (id: number) => 'pqr:fm-radio:resume:v1:' + id;
type Resume = { level: number; draft?: string };

export function readResume(id: number, total: number): Resume | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(resumeKey(id)) ?? 'null');
    if (!Number.isInteger(value?.level) || value.level < 0 || value.level > total) return;
    return { level: value.level, draft: typeof value.draft === 'string' ? value.draft : undefined };
  } catch {
    return;
  }
}

export function saveResume(id: number, level: number, onFailure: () => void, draft?: string) {
  try {
    if (draft !== undefined && alreadySolved(id)) return;
    localStorage.setItem(resumeKey(id), JSON.stringify({ level, draft }));
  } catch {
    onFailure();
  }
}

export type Readings = Record<number, number | null>;

// Only the isolated demo has synthetic readings. Use different examples so
// the preview shows zero, partial and full reveals on the same scale.
const previewSteps = [
  0, 4, 3, 11, 9, 1, 6, 7, 13, 0, 3, 6, 5, 11, 12, 7, 4, 15, 8, 9, 2, 0, 31, 4, 14, 5, 13, 9, 9,
];

export function initialReadings(puzzles: RadioPuzzle[], preview?: ReadonlySet<number>): Readings {
  return Object.fromEntries(
    puzzles.map(({ id, spectrum }, i) => {
      if (!preview) return [id, readReading(id, spectrumSize(spectrum))];
      return [id, preview.has(id) ? Math.min(spectrumSize(spectrum), previewSteps[i] ?? 0) : null];
    }),
  );
}

export const percentOf = (opened: number, total: number) =>
  Math.round((1000 * opened) / total) / 10;

function summarize(stations: { opened: number | null; total: number }[]) {
  let opened = 0;
  let total = 0;
  let missing = 0;
  let zero = 0;
  for (const station of stations) {
    total += station.total;
    if (station.opened === null) missing++;
    else {
      opened += station.opened;
      if (station.opened === 0) zero++;
    }
  }
  const percent = missing || !total ? null : percentOf(opened, total);
  return { opened, total, percent, missing, zero };
}

export type ReadingSection = {
  name: string;
  items: { puzzle: RadioPuzzle; solved: boolean }[];
};

export function receptionReport(sections: ReadingSection[], readings: Readings, complete: boolean) {
  const banks = sections.map(({ name, items }) => {
    const stations = items.map(({ puzzle, solved }) => {
      const total = spectrumSize(puzzle.spectrum);
      const value = readings[puzzle.id];
      const opened = solved && value != null && value >= 0 && value <= total ? value : null;
      return { id: puzzle.id, solved, total, opened };
    });
    const solved = stations.filter((s) => s.solved).length;
    return { name, stations, solved, ...summarize(stations) };
  });
  // Every grid space has the same weight. Do not average question or bank percentages.
  const summary = summarize(
    (complete ? banks : banks.slice(0, 1)).flatMap((bank) => bank.stations),
  );
  return { banks, summary };
}
