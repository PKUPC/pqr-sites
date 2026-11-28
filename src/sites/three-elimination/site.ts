import catalog from '../catalog.json' with { type: 'json' };
import type { ThreeEliminationPuzzle } from './types';

export const site = catalog.find((entry) => entry.id === 'three-elimination')!;

export function getAuthors(puzzle: Pick<ThreeEliminationPuzzle, 'author'>) {
  return puzzle.author?.split(', ').filter(Boolean) ?? [];
}
