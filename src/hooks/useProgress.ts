import { useState } from 'react';
import { decodeProgress, encodeProgress, progressKey } from '../lib/progress';
import type { Puzzle } from '../types/puzzle';

export function useProgress(id: string, puzzles: Pick<Puzzle, 'id'>[], preview: boolean) {
  const read = () =>
    decodeProgress(
      localStorage.getItem(progressKey(id)),
      puzzles.map((p) => p.id),
    );
  const [snapshot, setSnapshot] = useState(() => {
    const answers: Record<number, string> = {};
    if (preview)
      return { solved: new Set(puzzles.map((puzzle) => puzzle.id)), answers, warning: '' };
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
    if (preview) return;
    const solved = new Set(snapshot.solved).add(puzzleId);
    let answers = { ...snapshot.answers, [puzzleId]: answer };
    let warning = '';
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
  return { ...snapshot, solve };
}
