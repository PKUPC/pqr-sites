import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

function fixture(run: (root: string) => void, siteId = 'example') {
  const root = mkdtempSync(join(tmpdir(), 'pqr-transformers-'));
  try {
    mkdirSync(join(root, 'scripts/transformer'), { recursive: true });
    mkdirSync(join(root, 'src/sites', siteId), { recursive: true });
    for (const name of ['prepare.mjs', 'validate.mjs'])
      copyFileSync(new URL(`../../scripts/${name}`, import.meta.url), join(root, 'scripts', name));
    writeFileSync(join(root, 'src/sites/catalog.json'), JSON.stringify([{ id: siteId, count: 1 }]));
    writeFileSync(
      join(root, 'src/sites', siteId, 'puzzles.json'),
      JSON.stringify([{ id: 1, question: '问', answers: '答' }]),
    );
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const prepare = (root: string) =>
  execFileSync(process.execPath, [join(root, 'scripts/prepare.mjs')], { stdio: 'pipe' });
const output = (root: string) =>
  JSON.parse(readFileSync(join(root, 'src/generated/example.json'), 'utf8'));

it('validates ordinary puzzles without generating a copy', () =>
  fixture((root) => {
    prepare(root);
    expect(existsSync(join(root, 'src/generated/example.json'))).toBe(false);
    writeFileSync(
      join(root, 'src/sites/example/puzzles.json'),
      JSON.stringify([{ id: 1, question: ['问'], answers: '答' }]),
    );
    expect(() => prepare(root)).toThrow(/Missing question/);
  }));

it('checks the question count for directly imported puzzles', () =>
  fixture((root) => {
    writeFileSync(
      join(root, 'src/sites/catalog.json'),
      JSON.stringify([{ id: 'example', count: 2 }]),
    );
    expect(() => prepare(root)).toThrow(/catalog count differs/);
  }));

it('validates fifth-edition question parts without generating a copy', () =>
  fixture((root) => {
    const source = join(root, 'src/sites/three-elimination/puzzles.json');
    writeFileSync(
      source,
      JSON.stringify([
        { id: 1, question: [{ hidden: [{ multiple: '三' }] }, '沙市'], answers: '海南' },
      ]),
    );
    prepare(root);
    expect(existsSync(join(root, 'src/generated/three-elimination.json'))).toBe(false);
    writeFileSync(source, JSON.stringify([{ id: 1, question: [], answers: '海南' }]));
    expect(() => prepare(root)).toThrow(/Missing question/);
  }, 'three-elimination'));

it('generates with a same-named asynchronous transformer and cleans up after its removal', () =>
  fixture((root) => {
    const transformer = join(root, 'scripts/transformer/example.mjs');
    writeFileSync(
      transformer,
      'export async function transform(puzzles) { return puzzles.map(puzzle => ({...puzzle, prepared: true})); }',
    );
    prepare(root);
    expect(output(root)).toEqual([{ id: 1, question: '问', answers: '答', prepared: true }]);
    expect(JSON.parse(readFileSync(join(root, 'src/sites/example/puzzles.json'), 'utf8'))).toEqual([
      { id: 1, question: '问', answers: '答' },
    ]);
    rmSync(transformer);
    prepare(root);
    expect(existsSync(join(root, 'src/generated/example.json'))).toBe(false);
  }));

it('fails instead of silently bypassing an invalid transformer', () =>
  fixture((root) => {
    writeFileSync(join(root, 'scripts/transformer/example.mjs'), 'export const other = true;');
    expect(() => prepare(root)).toThrow(/expected an exported transform function/);
    writeFileSync(
      join(root, 'scripts/transformer/example.mjs'),
      'export function transform() { throw new Error("Transformer failed"); }',
    );
    expect(() => prepare(root)).toThrow(/Transformer failed/);
  }));
