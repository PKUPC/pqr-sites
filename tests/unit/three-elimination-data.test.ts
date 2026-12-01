import { expect, it } from 'vitest';
import { validatePuzzles } from '../../scripts/validate.mjs';
import puzzles from '../../src/sites/three-elimination/puzzles.json' with { type: 'json' };
import type { ThreeEliminationPuzzle } from '../../src/sites/three-elimination/types';
import type { NumberPart } from '../../src/sites/three-elimination/components/Multiples/numberRuns';

const questions: ThreeEliminationPuzzle[] = puzzles;
const text = (parts: NumberPart[]) =>
  parts
    .map((part) =>
      typeof part === 'string' ? part : 'multiple' in part ? part.multiple : part.number,
    )
    .join('');

it('accepts structured questions with the validator option enabled', () => {
  expect(() => validatePuzzles(questions, { allowQuestionParts: true })).not.toThrow();
  expect(() => validatePuzzles(questions)).toThrow(/Missing question/);
});

it('preserves the authored punctuation and restores the two ix fragments inside words', () => {
  function read(id: number, original: boolean) {
    const { question } = questions.find((puzzle) => puzzle.id === id)!;
    return question
      .map((part) => {
        if (typeof part === 'object' && 'hidden' in part) return original ? text(part.hidden) : '';
        if (typeof part === 'object' && 'masked' in part) return original ? '' : text(part.masked);
        return text([part]);
      })
      .join('');
  }
  expect(read(32, false)).toBe('英文单词 s 的意思是，单词 m 的意思是什么？');
  expect(read(32, true)).toBe('英文单词 six 的意思是 6，单词 mix 的意思是什么？');
  expect(read(33, false)).toBe('植物大战僵尸中，花费为阳光，一次对僵尸造成点伤害的植物是？');
  expect(read(33, true)).toBe(
    '在植物大战僵尸中花费为 150 阳光，一次对僵尸造成 1800 点伤害的植物是？',
  );
});

it('keeps whole expressions together and reference markings aligned with accepted answers', () => {
  const language = questions.find(({ id }) => id === 6)!;
  expect(
    language.explanation!.flatMap((part) =>
      typeof part === 'object' && 'multiple' in part ? [part.multiple] : [],
    ),
  ).toEqual(['60 + 15', '75']);
  for (const puzzle of questions) {
    if (puzzle.referenceParts) expect(text(puzzle.referenceParts)).toBe([puzzle.answers].flat()[0]);
  }
});
