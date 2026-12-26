import { expect, it } from 'vitest';
import sourcePuzzles from '../../src/sites/fm-radio/puzzles.json' with { type: 'json' };
import { acceptsAnswer, normalizeAnswer } from '../../src/lib/answers';
import { mainIds, puzzles, stationIds } from '../../src/sites/fm-radio/data';
import { visibleRun } from '../../src/sites/fm-radio/types';
import { receptionReport } from '../../src/sites/fm-radio/reception';
import { selectStations } from '../../src/sites/fm-radio/selection';
import { readRadioView } from '../../src/sites/fm-radio/useRadioView';
import { beginDialMotion } from '../../src/sites/fm-radio/components/Tuner/dialMotion';

const dial = { left: 0, top: 0, width: 200, height: 200 };
const center = { clientX: 100, clientY: 100 };
function rim(degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  return { clientX: 100 + 80 * Math.cos(angle), clientY: 100 + 80 * Math.sin(angle) };
}

it('tracks the hand through ±180° and discards extra turns at the stops', () => {
  let angle = 170;
  const turn = beginDialMotion(rim(angle), dial, 0, 41);
  for (let i = 1; i <= 48; i++) {
    angle += 15;
    const position = turn(rim(angle))!;
    expect(position.angle).toBeCloseTo(Math.min(250, 15 * i));
    expect(position.step).toBe(Math.round((position.angle * 41) / 250));
  }
  const back = turn(rim(angle - 6))!;
  expect(back.angle).toBeCloseTo(244);
  expect(back.step).toBe(40);
  for (let i = 1; i <= 48; i++) turn(rim((angle -= 15)));
  expect(turn(rim(angle))?.angle).toBe(0);
  expect(turn(rim(angle + 6))?.step).toBe(1);
});

it('moves between printed ticks on short questions and re-anchors after crossing the hub', () => {
  const turn = beginDialMotion(rim(0), dial, 0, 8);
  expect(turn(rim(3))?.angle).toBeCloseTo(3);
  expect(turn(rim(12))?.step).toBe(0);
  expect(turn(rim(16))?.step).toBe(1);
  expect(turn(center)?.angle).toBeCloseTo(16);
  expect(turn(rim(196))?.angle).toBeCloseTo(16);
  expect(turn(rim(200))?.angle).toBeCloseTo(20);
});

it('keeps a turn on the metal or scale after the first movement drifts in or out', () => {
  for (const radius of [52, 80, 130]) {
    for (const direction of [-1, 1]) {
      const turn = beginDialMotion({ clientX: 100 + radius, clientY: 100 }, dial, 12, 25);
      const r = radius + direction * 15;
      expect(turn({ clientX: 100 + r, clientY: 100 })?.step).toBe(12);
      expect(turn({ clientX: 100, clientY: 100 + direction * r })?.step).toBe(12 + direction * 9);
    }
  }
});

it('distinguishes a tap, a swipe on the readout and a straight swipe across the axle', () => {
  const turn = beginDialMotion(rim(180), dial, 5, 25);
  expect(turn({ clientX: 23, clientY: 101 })).toBeNull();
  expect(turn({ clientX: 60, clientY: 100 })?.step).toBe(5);
  expect(turn(center)?.step).toBe(5);
  expect(turn(rim(0))?.step).toBe(6);
  const slide = beginDialMotion({ clientX: 100, clientY: 55 }, dial, 5, 25);
  expect(slide({ clientX: 50, clientY: 55 })?.step).toBe(4);
});

it('aggregates first-solve steps across the completed banks without counting missing records as zero', () => {
  const readings = Object.fromEntries(puzzles.map((p) => [p.id, 0]));
  readings[2] = 9;
  readings[7] = 33;
  readings[24] = 12;
  const allSolved = new Set(stationIds);
  const pending = receptionReport(allSolved, readings, 7);
  expect(pending.banks[0].solved).toBe(17);
  expect(pending.mainComplete).toBe(false);
  expect(pending.complete).toBe(false);

  const main = receptionReport(new Set(mainIds), readings);
  expect(main.mainComplete).toBe(true);
  expect(main.complete).toBe(false);
  expect(main.summary).toEqual({
    zero: 16,
    opened: 42,
    total: 336,
    percent: 12.5,
    missing: 0,
  });
  const all = receptionReport(allSolved, readings);
  expect(all.banks.map((bank) => bank.summary.percent)).toEqual([12.5, 8.2]);
  expect(all.summary).toEqual({
    zero: 22,
    opened: 54,
    total: 482,
    percent: 11.2,
    missing: 0,
  });
  const old = receptionReport(allSolved, { ...readings, 7: null, 2: 10 });
  expect(old.banks.map((bank) => bank.summary.percent)).toEqual([null, 8.2]);
  expect(old.summary).toMatchObject({
    percent: null,
    missing: 2,
  });
});

function byId(id: number) {
  return puzzles.find((puzzle) => puzzle.id === id)!;
}

it('uses the same filtered order for station keys, wraparound and the last solved letter', () => {
  const { channels } = receptionReport(new Set([26]), {});
  const filter = { author: 'Xqbk', unsolved: true };
  const keys = (id: number) => selectStations(channels, id, filter);
  expect(stationIds.filter(keys(26).visible)).toEqual([26, 29]);
  expect(keys(26).nextUnsolved).toBe(29);
  expect(stationIds.filter(keys(29).visible)).toEqual([29]);
  expect(keys(29).nextUnsolved).toBeUndefined();
  expect(keys(2).firstMatch).toBe(29);
  const last = receptionReport(new Set([29]), {});
  expect(selectStations(last.channels, 29, filter).nextUnsolved).toBe(26);
  const finished = receptionReport(new Set([26, 29]), {});
  expect(selectStations(finished.channels, 29, filter)).toMatchObject({
    onlyUnsolved: false,
    nextUnsolved: undefined,
  });
});

it('separates progress storage, answering and automatic completion in preview links', () => {
  const view = (search: string) => readRadioView(new URLSearchParams(search));
  expect(view('').progress).toEqual({ mode: 'saved' });
  const blank = Object.fromEntries(stationIds.map((id) => [id, null]));
  for (const query of ['preview', 'preview=', 'preview=unknown']) {
    expect(view(query).progress).toEqual({
      mode: 'practice',
      initialSolvedIds: [],
      readings: blank,
    });
  }
  expect(view('preview=screen&stage=letter')).toMatchObject({
    progress: { mode: 'practice', initialSolvedIds: [], readings: blank },
    sample: 'letter',
    completion: 'off',
  });
  const review = view('preview=letter');
  expect(review.progress).toMatchObject({
    mode: 'readonly',
    initialSolvedIds: stationIds,
    readings: blank,
  });
  expect(review.completion).toBe('off');
  expect(review.stationMeter?.(8, 18).text).toBe('08/18');
  expect(review.stationMeter?.(0, 7).text).toBe('7 题');
  for (const mode of ['presets', 'completion']) {
    const completion = mode === 'presets' ? 'manual' : 'auto';
    expect(view('preview=' + mode + '&stage=main')).toMatchObject({
      progress: { mode: 'practice', initialSolvedIds: mainIds, readings: { 2: 0, 24: null } },
      completion,
    });
    expect(view('preview=' + mode)).toMatchObject({
      progress: { mode: 'readonly', initialSolvedIds: stationIds, readings: { 2: 0, 24: 8 } },
      completion,
    });
  }
});

it('keeps the programme order and difficulty separate from persistent channel IDs', () => {
  const main = puzzles.slice(0, 18);
  const dlc = puzzles.slice(18);
  expect(main.every((p) => !p.dlc)).toBe(true);
  expect(dlc.every((p) => p.dlc)).toBe(true);
  expect(main.map((p) => p.id)).toEqual([
    2, 19, 12, 3, 13, 5, 14, 17, 1, 6, 4, 9, 10, 11, 8, 15, 16, 7,
  ]);
  expect(dlc.map((p) => p.id)).toEqual([24, 27, 23, 25, 26, 30, 29]);
  expect(main.map((p) => p.difficulty)).toEqual([
    1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 5,
  ]);
  expect(dlc.map((p) => p.difficulty)).toEqual([1, 2, 3, 3, 3, 4, 5]);
  expect(byId(12).author).toBe('Winfrid');
  expect(byId(26).author).toBe('Xqbk');
  expect(byId(29).author).toBe('Xqbk');
});

it.each(sourcePuzzles)(
  'matches every decoded character to the original in channel $id',
  (puzzle) => {
    const source = Array.from(puzzle.question).filter((char) => !/[\s\p{P}]/u.test(char));
    const counts = new Map<string, number>();
    for (const char of source) counts.set(char, (counts.get(char) ?? 0) + 1);
    const frequencies = Array.from(new Set(counts.values())).sort((a, b) => b - a);
    expect(puzzle.spectrum.map((band) => band.frequency)).toEqual(frequencies);
    const { spectrum, letter, accepted } = byId(puzzle.id);
    const { bands, total } = spectrum;
    const glyphs = letter.parts.flat();
    expect(glyphs.map(({ ch }) => ch).join('')).toBe(puzzle.question);
    expect(glyphs.map(({ frequency }) => frequency)).toEqual(
      Array.from(puzzle.question, (ch) => counts.get(ch)),
    );
    expect(accepted).toEqual([...[puzzle.answers].flat(), ...(puzzle.aliases ?? [])]);
    expect(bands.map((band) => band.frequency)).toEqual(frequencies);
    expect(total).toBe(counts.size);
    for (const [index, band] of bands.entries()) {
      const chars = Array.from(counts)
        .filter(([, n]) => n === band.frequency)
        .map(([c]) => c);
      expect(band.count).toBe(chars.length);
      const order = puzzle.spectrum[index].chars.match(/\S/gu)!;
      expect(band.cells.map((cell) => cell.text)).toEqual(
        order.map((ch) => ch.repeat(band.frequency)),
      );
      expect([...order].sort()).toEqual(chars.sort());
    }
    expect(Array.from(decoded(puzzle.id).join('')).sort()).toEqual(source.sort());
  },
);

it('shares scales by total and places each station on its own bank and track', () => {
  const scales = new Map<number, unknown>();
  const labels = new Map<string, number>();
  for (const { bank, number, label, spectrum } of puzzles) {
    const { total, scale, bands, frequencyAt } = spectrum;
    expect(number).toBe((labels.get(bank) ?? 0) + 1);
    expect(label).toBe(String(number).padStart(2, '0'));
    labels.set(bank, number);
    if (scales.has(total)) expect(scale).toBe(scales.get(total));
    scales.set(total, scale);
    expect(scale.ticks).toHaveLength(total + 1);
    expect(scale.ticks[total].position.left).toBe('100%');
    expect(scale.dial.filter((tick) => tick.value !== null)).toHaveLength(total + 1);
    expect(frequencyAt).toHaveLength(total + 1);
    for (const band of bands) {
      expect(band.picker['--from']).toBe(scale.ticks[band.offset].position.left);
      expect(band.picker['--span']).toBe(scale.ticks[band.count].position.left);
      expect(frequencyAt[band.offset + 1]).toBe(band.frequency);
      expect(frequencyAt[band.offset + band.count]).toBe(band.frequency);
    }
  }
});

function decoded(id: number, step = Infinity) {
  return byId(id).spectrum.bands.map(({ cells }) =>
    cells.map((cell) => visibleRun(cell, step)).join(''),
  );
}

it('classifies the full spectrum by character count, number of bands and repeated cells', () => {
  const density = (id: number) => byId(id).spectrum.density;
  expect(density(2)).toBe('short');
  expect(density(1)).toBe('regular');
  expect(density(10)).toBe('dense'); // 32 distinct characters
  expect(density(30)).toBe('dense'); // Five bands, only eleven characters
  expect(density(14)).toBe('dense'); // A single group of 100 zeros
});

it.each(puzzles)('one step reveals exactly one distinct character in channel $id', (puzzle) => {
  const { total, frequencyAt, bands } = puzzle.spectrum;
  expect(frequencyAt[0]).toBe(bands[0].frequency);
  let before = '';
  for (let step = 1; step <= total; step++) {
    const current = decoded(puzzle.id, step).join('');
    expect(current.startsWith(before)).toBe(true);
    const added = Array.from(current.slice(before.length));
    expect(added).toHaveLength(frequencyAt[step]);
    expect(new Set(added).size).toBe(1);
    expect(before).not.toContain(added[0]);
    before = current;
  }
});

it('fine-tunes across repeated and single characters without consuming a step for spaces', () => {
  expect(decoded(1, 0)).toEqual(['', '', '']);
  expect(decoded(1, 2)).toEqual(['音音音音', '歌歌', '']);
  expect(decoded(1, 3)[1]).toBe('歌歌镜镜');
  expect(decoded(1, 4)[1]).toBe('歌歌镜镜别别');
  expect(decoded(1, 5)[1]).toBe('歌歌镜镜别别的的');
  expect(decoded(1, 7)[2]).toBe('');
  expect(decoded(1, 8)[2]).toBe('初');
  expect(decoded(1, 9)[2]).toBe('初未');
  expect(decoded(23, 1)[0]).toBe('的的');
  expect(decoded(23, 2)[0]).toBe('的的拜拜');
  expect(decoded(6, 3)).toEqual(['娃娃娃娃娃娃娃', '二二', '大']);
});

it('keeps the authored order without showing grouping spaces', () => {
  const question = (id: number) => sourcePuzzles.find((p) => p.id === id)!.question;
  expect(decoded(1)).toEqual([
    '音音音音',
    '歌歌镜镜别别的的性性位位',
    '初未来铃连巡流这四虚拟手中谁与其余几不同',
  ]);
  expect(decoded(14)[0]).toBe('0'.repeat(100));
  expect(question(23)).toContain('常常会在哪家店里听到？');
  expect(decoded(23)).toEqual(['的的拜拜嗨嗨有有所所说说对对常常', '烦恼快乐会在哪家店里听到']);
  expect(question(24)).toBe('上上下下左左右右BA是哪款游戏的作弊码？');
  expect(question(26)).toMatch(/这是什么文章？$/);
  expect(decoded(24)).toEqual(['上上下下左左右右', 'BA是哪款游戏的作弊码']);
  expect(question(27).split('\n').slice(0, 9)).toHaveLength(9);
  expect(decoded(27)[0]).toBe(
    '987654321'
      .split('')
      .map((c) => c.repeat(9))
      .join(''),
  );
});

it.each(puzzles)(
  'keeps answers unambiguous and optional notes nonempty for channel $id',
  (puzzle) => {
    const variants = puzzle.accepted.map((a) => normalizeAnswer(a));
    expect(variants).not.toContain('');
    expect(new Set(variants).size).toBe(variants.length);
    if (puzzle.explanation !== undefined) expect(puzzle.explanation.trim()).not.toBe('');
  },
);

it('recognizes equivalent guesses without matching subsets or other pairs', () => {
  const accepts = (id: number, value: string) => acceptsAnswer(value, byId(id).accepted);
  for (const value of ['春', '春季', '春天']) expect(accepts(3, value)).toBe(true);
  for (const value of ['山西和山东', '山东、山西', '山西省与山东省', '山东 山西'])
    expect(accepts(11, value)).toBe(true);
  for (const value of ['山东', '山西和山西', '山东和河南', '山东和山西和河北'])
    expect(accepts(11, value)).toBe(false);
  expect(accepts(3, '立春')).toBe(false);
  expect(accepts(1, '镜音铃')).toBe(false);
  expect(accepts(24, 'Contra')).toBe(true);
});
