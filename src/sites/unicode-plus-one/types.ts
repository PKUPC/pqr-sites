import type { Puzzle } from '../../types/puzzle';

export interface UnicodePuzzle extends Puzzle {
  dlc?: boolean;
  glyphs: string[];
  originalGlyphs: string[];
}
