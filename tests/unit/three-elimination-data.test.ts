import { expect, it } from 'vitest';
import source from '../../src/sites/three-elimination/puzzles.json' with { type: 'json' };
import generated from '../../src/generated/three-elimination.json' with { type: 'json' };
import type { ThreeEliminationPuzzle } from '../../src/sites/three-elimination/types';
import type { NumberPart } from '../../src/sites/three-elimination/components/Multiples/numberRuns';

const prepared: ThreeEliminationPuzzle[] = generated;
const text = (parts: NumberPart[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.number)).join('');
const multiples = (parts: NumberPart[]) =>
  parts.flatMap((part) => (typeof part !== 'string' && part.multiple ? [part.number] : []));

it('reconstructs both authored versions, labels and spatial clues from the build output', () => {
  expect(prepared.map(({ id }) => id)).toEqual(source.map(({ id }) => id));
  prepared.forEach((puzzle, i) => {
    const raw = source[i];
    expect(puzzle.hasReveal).toBe(
      Boolean(raw.originalQuestion || raw.originalBoard || raw.originalRebus || raw.explanation),
    );
    for (const original of [false, true]) {
      const visible = puzzle.questionParts.filter(
        (part) => part.originalOnly === undefined || part.originalOnly === original,
      );
      expect(visible.map((part) => text(part.runs)).join('')).toBe(
        original ? (raw.originalQuestion ?? raw.question) : raw.question,
      );
      expect(
        puzzle.rebus?.map((row) =>
          row.map((cell) => text(original ? (cell.original ?? cell.masked) : cell.masked)),
        ),
      ).toEqual(original ? (raw.originalRebus ?? raw.rebus) : raw.rebus);
    }
    expect(puzzle.board?.map(text)).toEqual(raw.originalBoard);
    expect(puzzle.explanation && text(puzzle.explanation)).toBe(raw.explanation);
    expect(puzzle.source && text(puzzle.source)).toBe(raw.source);
    expect(text(puzzle.referenceParts)).toBe([raw.answers].flat()[0]);
    expect(puzzle.authorNames.map(text)).toEqual(raw.author.split(', '));
  });
});

it('marks whole numerical expressions and the nine Sudoku rows before rendering', () => {
  const language = prepared.find(({ id }) => id === 6)!;
  expect(multiples(language.explanation!)).toEqual(['60 + 15', '75']);
  const radius = prepared.find(({ id }) => id === 27)!;
  expect(radius.questionParts.flatMap((part) => multiples(part.runs))).toEqual(['69', '90']);
  const sudoku = prepared.find(({ id }) => id === 23)!;
  expect(sudoku.board!.flatMap(multiples)).toEqual(
    source.find(({ id }) => id === 23)!.originalBoard,
  );
});
