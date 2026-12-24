import { useState } from 'react';
import { decodeProgress, encodeProgress, progressKey } from '../lib/progress';
import type { Puzzle } from '../types/puzzle';

// Preview data and the right to answer are independent of each other.
export type ProgressOptions =
  { mode: 'saved' } | { mode: 'readonly' | 'practice'; initialSolvedIds: readonly number[] };

export function useProgress(id: string, puzzles: Pick<Puzzle, 'id'>[], options: ProgressOptions) {
  const read = () =>
    decodeProgress(
      localStorage.getItem(progressKey(id)),
      puzzles.map((p) => p.id),
    );
  const [snapshot, setSnapshot] = useState(() => {
    const answers: Record<number, string> = {};
    if (options.mode !== 'saved')
      return { solved: new Set(options.initialSolvedIds), answers, warning: '' };
    try {
      return { ...read(), warning: '' };
    } catch {
      return {
        solved: new Set<number>(),
        answers,
        warning: '当前浏览器无法读取本地进度；仍可正常答题。',
      };
    }
  });
  function solve(puzzleId: number, answer: string) {
    if (options.mode === 'readonly') return;
    const solved = new Set(snapshot.solved).add(puzzleId);
    let answers = { ...snapshot.answers, [puzzleId]: answer };
    let warning = '';
    if (options.mode === 'practice') {
      setSnapshot({ solved, answers, warning });
      return;
    }
    try {
      const stored = read();
      for (const id of stored.solved) solved.add(id);
      answers = snapshot.warning
        ? { ...stored.answers, ...answers }
        : { ...answers, ...stored.answers, [puzzleId]: answer };
      localStorage.setItem(progressKey(id), encodeProgress(solved, answers));
    } catch {
      warning = '当前浏览器无法保存进度；关闭或刷新后，本次新增进度可能丢失。';
    }
    setSnapshot({ solved, answers, warning });
  }
  // A site can accept progress from another tab without saving it back or
  // treating an incoming answer as a local submission.
  function mergeProgress(incoming: ReturnType<typeof decodeProgress>) {
    if (options.mode !== 'saved') return;
    setSnapshot((previous) => ({
      ...previous,
      solved: new Set([...previous.solved, ...incoming.solved]),
      answers: { ...incoming.answers, ...previous.answers },
    }));
  }
  return { ...snapshot, solve, mergeProgress };
}
