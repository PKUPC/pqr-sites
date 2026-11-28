import type { Puzzle } from '../../types/puzzle';

export interface QuizProgress {
  main: { score: number; total: number };
  dlc: { score: number; total: number };
}

export interface ThreeEliminationPuzzle extends Puzzle {
  originalQuestion?: string;
  dlc?: boolean;
  explanation?: string;
  source?: string;
  originalBoard?: string[];
  rebus?: string[][];
  originalRebus?: string[][];
}
