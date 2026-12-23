import { useState } from 'react';
import { decodeProgress, encodeProgress, progressKey } from '../lib/progress';
import type { Puzzle } from '../types/puzzle';

// A preview starts with all puzzles or a specific subset solved. Its progress
// never touches the player's saved answers, even when they keep playing.
export function useProgress(
  id: string,
  puzzles: Pick<Puzzle, 'id'>[],
  preview: boolean | readonly number[],
) {
  const read = () =>
    decodeProgress(
      localStorage.getItem(progressKey(id)),
      puzzles.map((p) => p.id),
    );
  const [snapshot, setSnapshot] = useState(() => {
    const answers: Record<number, string> = {};
    if (preview) {
      const ids = preview === true ? puzzles.map((puzzle) => puzzle.id) : preview;
      return { solved: new Set(ids), answers, warning: '' };
    }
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
    if (preview === true) return;
    const solved = new Set(snapshot.solved).add(puzzleId);
    let answers = { ...snapshot.answers, [puzzleId]: answer };
    let warning = '';
    if (preview) {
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
    if (preview) return;
    setSnapshot((previous) => ({
      ...previous,
      solved: new Set([...previous.solved, ...incoming.solved]),
      answers: { ...incoming.answers, ...previous.answers },
    }));
  }
  return { ...snapshot, solve, mergeProgress };
}
