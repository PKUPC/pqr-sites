import type { PrivacyPuzzle } from './types';

export const site = { id: 'protect-privacy', title: '保护隐私', edition: 4 } as const;

export function getAuthors(puzzle: Pick<PrivacyPuzzle, 'author'>) {
  return (
    puzzle.author
      ?.split('、')
      .map((author) => author.trim())
      .filter(Boolean) ?? []
  );
}
