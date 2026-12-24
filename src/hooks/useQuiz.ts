import { useRef, useState } from 'react';
import { useProgress } from './useProgress';
import type { Puzzle } from '../types/puzzle';

export interface QuizCardProps<T> {
  puzzle: T;
  index: number;
  solved: boolean;
  savedAnswer?: string;
  hidden: boolean;
  onSolve: (id: number, input: HTMLInputElement | null, answer: string) => void;
}

/** Progress and filtering are independent of a site's layout or question renderer. */
export function useQuiz<T extends Pick<Puzzle, 'id' | 'author' | 'difficulty'>>({
  storageId,
  puzzles,
  preview = false,
  getAuthors = (puzzle) => (puzzle.author ? [puzzle.author] : []),
}: {
  storageId: string;
  puzzles: T[];
  preview?: boolean;
  getAuthors?: (puzzle: T) => string[];
}) {
  const progress = useProgress(
    storageId,
    puzzles,
    preview
      ? { mode: 'readonly', initialSolvedIds: puzzles.map((puzzle) => puzzle.id) }
      : { mode: 'saved' },
  );
  const [author, setAuthor] = useState('');
  const [order, setOrder] = useState('original');
  const returnFocus = useRef<HTMLInputElement | null>(null);
  const authors = [...new Set(puzzles.flatMap(getAuthors))].sort((a, b) =>
    a.localeCompare(b, 'zh-CN'),
  );
  const hasDifficulty = puzzles.some((puzzle) => puzzle.difficulty !== undefined);
  const sorted = puzzles.map((puzzle, index) => ({ puzzle, index }));
  if (order !== 'original')
    sorted.sort((a, b) => {
      const level = (puzzle: T) =>
        puzzle.difficulty === undefined
          ? Infinity
          : order === 'hard'
            ? -puzzle.difficulty
            : puzzle.difficulty;
      return level(a.puzzle) - level(b.puzzle) || a.index - b.index;
    });
  const solve = (id: number, input: HTMLInputElement | null, answer: string) => {
    returnFocus.current = input;
    progress.solve(id, answer);
  };
  return {
    ...progress,
    solve,
    authors,
    hasDifficulty,
    author,
    setAuthor,
    order,
    setOrder,
    returnFocus,
    total: puzzles.length,
    complete: progress.solved.size === puzzles.length,
    items: sorted.map((item) => ({
      ...item,
      solved: progress.solved.has(item.puzzle.id),
      savedAnswer: progress.answers[item.puzzle.id],
      hidden: Boolean(author) && !getAuthors(item.puzzle).includes(author),
    })),
  };
}
