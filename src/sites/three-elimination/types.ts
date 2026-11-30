import type { Puzzle } from '../../types/puzzle';
import type { NumberPart } from './components/Multiples/numberRuns';

export interface QuizProgress {
  main: { score: number; total: number };
  dlc: { score: number; total: number };
}

export interface ThreeEliminationPuzzle extends Puzzle {
  dlc?: boolean;
  hasReveal: boolean;
  questionParts: { runs: NumberPart[]; originalOnly?: boolean }[];
  authorNames: NumberPart[][];
  referenceParts: NumberPart[];
  explanation?: NumberPart[];
  source?: NumberPart[];
  board?: NumberPart[][];
  rebus?: { masked: NumberPart[]; original?: NumberPart[] }[][];
}
