import type { Puzzle } from '../../types/puzzle';
import type { NumberPart } from './components/Multiples/numberRuns';

export interface QuizProgress {
  main: { score: number; total: number };
  dlc: { score: number; total: number };
}

export type QuestionPart = NumberPart | { hidden: NumberPart[] } | { masked: NumberPart[] };

export interface ThreeEliminationPuzzle extends Omit<Puzzle, 'question' | 'author'> {
  dlc?: boolean;
  authors: string[];
  question: QuestionPart[];
  referenceParts?: NumberPart[];
  explanation?: NumberPart[];
  source?: string | NumberPart[];
  originalBoard?: string[];
  rebus?: (NumberPart[] | { hidden: NumberPart[] })[][];
}
