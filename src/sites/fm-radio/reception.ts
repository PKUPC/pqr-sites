import { decodeProgress, progressKey } from '../../lib/progress';
import { programme } from './data';
import type { RadioPuzzle } from './types';

export const storageId = 'fm-radio';
export type SaveResultHandler = (storageKey: string, result: 'saved' | 'failed') => void;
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

export function saveReading(id: number, step: number, total: number, report: SaveResultHandler) {
  const storageKey = key(id);
  const previous = readReading(id, total);
  const next = Math.max(step, previous ?? 0);
  try {
    // Another tab may already have solved it before its storage event arrived.
    if (alreadySolved(id)) return previous;
    if (previous !== next) localStorage.setItem(storageKey, String(next));
  } catch {
    report(storageKey, 'failed');
    return next;
  }
  report(storageKey, 'saved');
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

export function saveResume(id: number, level: number, report: SaveResultHandler, draft?: string) {
  const storageKey = resumeKey(id);
  try {
    if (draft !== undefined && alreadySolved(id)) return;
    localStorage.setItem(storageKey, JSON.stringify({ level, draft }));
  } catch {
    report(storageKey, 'failed');
    return;
  }
  report(storageKey, 'saved');
}

export type Readings = Record<number, number | null>;

export function loadReadings(puzzles: RadioPuzzle[]): Readings {
  return Object.fromEntries(
    puzzles.map(({ id, spectrum }) => [id, readReading(id, spectrum.total)]),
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

// The deck and the completion card use the same station list. A stored answer
// becomes visible when its reply arrives or the player leaves the station.
export function receptionReport(
  solved: ReadonlySet<number>,
  readings: Readings,
  pendingId?: number,
) {
  const banks = programme.map(({ name, puzzles }) => {
    const stations = puzzles.map((puzzle) => {
      const { id, spectrum } = puzzle;
      const { total } = spectrum;
      const done = id !== pendingId && solved.has(id);
      const value = readings[id];
      const opened = done && value != null && value >= 0 && value <= total ? value : null;
      return { puzzle, solved: done, total, opened };
    });
    const count = stations.filter((s) => s.solved).length;
    return { name, stations, solved: count, summary: summarize(stations) };
  });
  const channels = banks.flatMap((bank) => bank.stations);
  const mainComplete = banks[0].solved === banks[0].stations.length;
  const complete = mainComplete && banks[1].solved === banks[1].stations.length;
  // Every grid space has the same weight. Do not average bank percentages.
  const summary = complete ? summarize(channels) : banks[0].summary;
  return { banks, channels, summary, mainComplete, complete };
}

export type RadioReport = ReturnType<typeof receptionReport>;
