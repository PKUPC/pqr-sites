import { expect, test, type Locator } from '@playwright/test';
import { completionSeenKey, progressKey } from '../../src/lib/progress';
import puzzles from '../../src/sites/fm-radio/puzzles.json' with { type: 'json' };
import {
  skipRules,
  radioUrl,
  submit,
  stored,
  radioEntries,
  progress,
  expectSolved,
  stationUrl,
  dialReading,
  answerInput,
  authorFilter,
  namedButton,
  seed,
  rulesSeen,
  byId,
  openWithClock,
  checkTransmission,
} from './radio-helpers';

test.beforeEach(skipRules);

const key = progressKey('fm-radio');
const seen = completionSeenKey('fm-radio');
const mainSeen = completionSeenKey('fm-radio:main');

function savedGame(entries: { id: number }[], opened: Record<number, number> = {}) {
  const solved = entries.map((p) => p.id);
  return {
    [key]: JSON.stringify({ version: 1, solved }),
    ...Object.fromEntries(
      solved.map((id) => ['pqr:fm-radio:reception:v1:' + id, String(opened[id] ?? 0)]),
    ),
  };
}
async function expectCompletionMeters(dialog: Locator, dlcSolved: number) {
  const main = dialog.getByRole('progressbar', { name: '正篇' });
  const dlc = dialog.getByRole('progressbar', { name: 'DLC' });
  await expect(main).toHaveAttribute('aria-valuenow', '18');
  await expect(main.locator('.score-reading')).toHaveText('18题');
  await expect(main.locator('.score-lights [data-known]')).toHaveCount(18);
  await expect(dlc).toHaveAttribute('aria-valuemax', '7');
  await expect(dlc).toHaveAttribute('aria-valuenow', String(dlcSolved));
  await expect(dlc.locator('.score-lights i')).toHaveCount(7);
  await expect(dlc.locator('.score-lights [data-known]')).toHaveCount(dlcSolved);
  await expect(dlc.locator('.score-reading')).toHaveText(
    dlcSolved === 7 ? '7题' : `${dlcSolved} / 7`,
  );
  await expect(dialog.locator('.score-reading svg')).toHaveCount(dlcSolved === 7 ? 2 : 1);
}

test('preset totals distinguish a finished bank from a partial one without opening the dialog', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?preview=presets&stage=main#ch-24');
  const banks = page.locator('.preset-deck .bank-meter');
  const dialog = page.getByRole('dialog');
  await expect(banks.locator('.bank-count')).toHaveText(['18题', '0 / 7']);
  await expect(banks.first().locator('.bank-count svg')).toBeVisible();
  await expect(banks.last().locator('.bank-count svg')).toHaveCount(0);
  await expect(dialog).not.toBeVisible();
  await submit(answerInput(page), [byId(24).answers].flat()[0]);
  await expect(banks.last().locator('progress')).toHaveJSProperty('value', 1);
  await expect(banks.last().locator('.bank-count')).toHaveText('1 / 7');

  await page.goto(radioUrl + '?preview=presets#ch-24');
  await expect(banks.locator('.bank-count')).toHaveText(['18题', '7题']);
  await expect(dialog).not.toBeVisible();
  const send = namedButton(page, '提交答案');
  const disabledBackground = await send.evaluate((key) => getComputedStyle(key).backgroundImage);
  await namedButton(page, '返回答题').click();
  await expect(answerInput(page)).toHaveJSProperty('readOnly', true);
  await expect(send).toBeDisabled();
  await expect(send).toHaveCSS('background-image', disabledBackground);
  const replay = banks.last().getByRole('button');
  await replay.click();
  await expectCompletionMeters(dialog, 7);
  await page.keyboard.press('Escape');
  await expect(replay).toBeFocused();
  expect(await radioEntries(page)).toEqual([]);
});

test('restore a draft at its own notch and save a correct transmission before the reply', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(stationUrl(17));
  const input = answerInput(page);
  const scale = page.getByRole('slider', { name: '文字显示进度' });
  await scale.fill('12');
  await scale.fill('7');
  await input.fill('暂存的猜想');
  await page.reload();
  await expect(input).toHaveValue('暂存的猜想');
  await expect(scale).toHaveValue('7');
  await expect(page.locator('.memory-label')).toHaveText('最多已查看 12 种字');
  await input.fill('回文');
  const saved = await input.evaluate((el, key) => {
    (el as HTMLInputElement).form!.requestSubmit();
    return JSON.parse(localStorage.getItem(key)!).answers[17];
  }, key);
  expect(saved).toBe('回文');
  await page.reload();
  await expect(input).toHaveValue('回文');
  await expect(page.locator('.reception')).toContainText('提前 10 格答出');
  await page.locator('.recall').click();
  await expect(scale).toHaveValue('7');
  expect(await dialReading(page, 17)).toBe('12');
});

test('both banks start at 01 and save progress independently', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(7));
  const main = progress(page, '正篇');
  const dlc = progress(page, 'DLC');
  await expect(page.locator('#channel')).toHaveText('正篇 18');
  await namedButton(page, 'DLC第 01 题').click();
  await expect(page).toHaveURL(stationUrl(24));
  await expect(page.locator('#channel')).toHaveText('DLC 01');
  await page.locator('.knob').click();
  await expect(page.locator('.graduations [data-cursor]')).toHaveText('01');
  const input = page.getByRole('textbox', { name: 'DLC第 1 题答案' });
  await submit(input, [byId(24).answers].flat()[0]);
  await expect(page.locator('.original')).toHaveText('上上下下左左右右BA是哪款游戏的作弊码？');
  await expect(dlc).toHaveJSProperty('value', 1);
  await expect(main).toHaveJSProperty('value', 0);
  await namedButton(page, 'DLC第 07 题').click();
  await namedButton(page, '正篇第 01 题').click();
  await expect(page.locator('#channel')).toHaveText('正篇 01');
  await expect(page.locator('.response input')).toHaveValue('');
  await submit(answerInput(page), '爷爷');
  await page.reload();
  await expect(main).toHaveJSProperty('value', 1);
  await expect(dlc).toHaveJSProperty('value', 1);
  await authorFilter(page).selectOption('小绿草');
  await expect(namedButton(page, 'DLC第 01 题，已解')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#channel')).toHaveText('DLC 01');
  await expect(main).toHaveJSProperty('max', 18);
  await expect(dlc).toHaveJSProperty('max', 7);
});

test('a saved channel keeps its answer after reordering and retired channels do not count', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate((storageKey) => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        solved: [1, 18, 19, 20, 21, 22, 23, 28],
        answers: { 1: '镜音连', 19: '西游记', 20: '图片', 23: '海底捞' },
      }),
    );
  }, key);
  await page.goto(radioUrl);
  await expect(page.locator('.keys button')).toHaveCount(25);
  await expect(page.locator('#channel')).toHaveText('正篇 01');
  await expect(answerInput(page)).toHaveValue('');
  await expectSolved(page, '正篇', 2);
  await expect(progress(page, '正篇')).toHaveJSProperty('max', 18);
  await expectSolved(page, 'DLC', 1);
  await expect(progress(page, 'DLC')).toHaveJSProperty('max', 7);
  await namedButton(page, '正篇第 02 题，已解').click();
  await expect(page).toHaveURL(stationUrl(19));
  await expect(answerInput(page)).toHaveValue('西游记');
  await expect(page.locator('.reception')).toHaveCount(0);
  await page.goto(stationUrl(1));
  await expect(page.locator('#channel')).toHaveText('正篇 09');
  await expect(answerInput(page)).toHaveValue('镜音连');
  await namedButton(page, 'DLC第 03 题，已解').click();
  await expect(page.locator('.original')).toContainText('常常会在哪家店里听到？');
  await page.locator('.recall').click();
  await expect(page.locator('.ratio .sr-only')).toHaveText(['2 × 8', '1 × 12']);
});

test('all 25 stations accept their answers and each completion opens once', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl);
  const dialog = page.getByRole('dialog');
  const lastMain = puzzles.filter((puzzle) => !puzzle.dlc).at(-1);
  const presets = page.locator('.keys button');
  for (const [index, puzzle] of puzzles.entries()) {
    const preset = presets.nth(index);
    await preset.click();
    await expect(preset).toHaveAttribute('aria-current', 'true');
    const input = answerInput(page);
    await expect(page.locator('.difficulty')).toHaveText('难度 ' + puzzle.difficulty);
    await submit(input, [puzzle.answers].flat()[0]);
    await expect(page.locator('.original')).toHaveText(puzzle.question);
    const note = page.locator('.station-note');
    if (puzzle.explanation) await expect(note.locator('p')).toHaveText(puzzle.explanation);
    else await expect(note).toHaveCount(0);
    await expect(page.locator('.readout .author')).toHaveText(puzzle.author);
    const reference = page.locator('.reference strong');
    await expect(reference).toHaveText([puzzle.answers].flat().join(' / '));
    if (puzzle.id === 14) {
      await expect(page.locator('.power-digits > span')).toHaveText([
        '1',
        ...Array.from({ length: 10 }, () => '0'.repeat(10)),
      ]);
    }
    if (puzzle.id === 27) {
      await expect(page.locator('.number-grid')).toHaveText(
        puzzle.question.split('\n').slice(0, 9).join('\n'),
      );
    }
    await expect(page.locator('.reception')).toContainText('仅凭字频答出');
    if (puzzle === lastMain) {
      await expect(dialog).toHaveAccessibleName('恭喜完成！');
      await expect(dialog).toContainText('欢迎继续挑战 DLC。');
      await expectCompletionMeters(dialog, 0);
      await expect(dialog.locator('.opening-rate strong')).toHaveText('0%');
      await expect(dialog.locator('.opening-count b')).toHaveText('0 / 336');
      await expect(dialog.locator('.completion-art')).not.toHaveAttribute('data-playing');
      await page.keyboard.press('Escape');
      await expect(input).toBeFocused();
      expect(await stored(page, mainSeen)).toBe('1');
      expect(await stored(page, seen)).toBeNull();
      await page.reload();
      const meter = namedButton(page, '从正篇进度查看通关界面');
      await expect(meter).toBeVisible();
      await expect(dialog).not.toBeVisible();
      await meter.click();
      await dialog.getByRole('button', { name: '继续浏览' }).click();
      await expect(meter).toBeFocused();
    }
  }
  await expect(dialog).toContainText('全部 25 道题');
  await expect(dialog.locator('.completion-kicker')).toHaveText('P&KU 群聊集萃 · 第 6 期');
  await expectCompletionMeters(dialog, 7);
  await expect(dialog.locator('.opening-count b')).toHaveText('0 / 482');
  await expect(dialog.locator('.completion-art')).toHaveAttribute('data-playing', 'true');
  await expect(dialog).not.toContainText('继续挑战');
  await page.keyboard.press('Escape');
  await expect(answerInput(page)).toBeFocused();
  await page.reload();
  await expectSolved(page, '正篇', 18);
  await expectSolved(page, 'DLC', 7);
  await expect(dialog).not.toBeVisible();
  const replay = namedButton(page, '回看通关');
  await replay.click();
  await namedButton(page, '继续浏览').click();
  await expect(replay).toBeFocused();
});

test('the opening rate keeps the furthest actual step across rewinds, replays and reloads', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(
    page,
    savedGame(
      puzzles.filter((p) => p.id !== 7),
      { 2: 9, 24: 12 },
    ),
  );
  await page.goto(stationUrl(7));
  const scale = page.getByRole('slider', { name: '文字显示进度' });
  await scale.fill('33');
  await scale.fill('5');
  await submit(answerInput(page), '顶针');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.opening-rate')).toHaveAttribute(
    'title',
    '每题按首次答对前最多查看的文字种数计算',
  );
  await expect(dialog.locator('.opening-rate strong')).toHaveText('11.2%');
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 482');
  await expect(dialog.locator('.bank-rate')).toHaveText(['12.5%', '8.2%']);
  await expect(dialog.locator('.opening-detail')).toContainText('22 题仅凭字频答出');
  const track = dialog.getByRole('slider', { name: '正篇逐题开格率' });
  await track.press('End');
  await expect(dialog.locator('.opening-detail')).toHaveText('正篇 18 · 33 / 41 格 · 80.5%');
  await track.press('Home');
  await expect(track).toHaveAttribute('aria-valuetext', '正篇 01 · 9 / 9 格 · 100%');
  await track.press('ArrowRight');
  await expect(dialog.locator('.opening-detail')).toHaveText('正篇 02 · 0 / 14 格 · 仅凭字频答出');
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 482');
  await page.keyboard.press('Escape');
  await page.locator('.knob').press('End');
  await page.reload();
  await namedButton(page, '回看通关').click();
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 482');
});

test('finishing the main and DLC banks together waits for the full solution and signs off once', async ({
  page,
}) => {
  const solved = puzzles.filter((p) => p.id !== 12).map((p) => p.id);
  await seed(page, { [key]: JSON.stringify({ version: 1, solved }) });
  const input = await openWithClock(page, 12);
  await submit(input, '人');
  await checkTransmission(page);
  await page.clock.fastForward(430);
  await expect(page.locator('.letter[data-printing]')).toBeVisible();
  await expect(page.locator('.station-note')).toBeHidden();
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toBeVisible();
  await page.clock.fastForward(850);
  await expect(page.locator('.station-note')).toContainText('斯芬克斯');
  await expect(dialog).not.toBeVisible();
  await page.clock.fastForward(600);
  await expect(dialog).toContainText('全部 25 道题');
  await expect(dialog.locator('.completion-art')).toHaveAttribute('data-playing', 'true');
  await expect(dialog.locator('.opening-rate')).toContainText('缺少 24 题记录');
  await expect(dialog.locator('.score-lights [data-zero]')).toHaveCount(1);
  await dialog.getByRole('slider', { name: '正篇逐题开格率' }).press('Home');
  await expect(dialog.locator('.opening-detail')).toHaveText('正篇 01 · 缺少记录');
  await page.clock.resume();
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(input).toBeFocused();
  expect(await stored(page, seen)).toBe('1');
  expect(await stored(page, mainSeen)).toBeNull();
  await page.reload();
  await expect(namedButton(page, '回看通关')).toBeVisible();
  await expect(dialog).not.toBeVisible();
});

test('a delayed reveal still leaves 600 ms to read the finished letter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seed(page, savedGame(puzzles.filter((p) => p.id !== 7)));
  const input = await openWithClock(page, 7);
  await submit(input, '顶针');
  await checkTransmission(page);
  await expectSolved(page, '正篇', 18);

  // Simulate a suspended tab. A late success timer starts printing at 1200 ms.
  await page.clock.fastForward(1200);
  const letter = page.locator('.letter[data-printing]');
  const dialog = page.getByRole('dialog');
  await expect(letter).toBeVisible();
  await page.clock.fastForward(670);
  // The previous fixed deadline (1870 ms) fell in the middle of this letter.
  await expect(letter).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.clock.fastForward(180);
  await expect(page.locator('.original:not(.printing)')).toBeVisible();
  await page.clock.fastForward(599);
  await expect(dialog).toHaveCount(0);
  await page.clock.fastForward(1);
  await expect(dialog).toContainText('全部 25 道题');
});

test('reopening the last letter after interrupting success restarts the reading time', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seed(page, savedGame(puzzles.filter((p) => p.id !== 7)));
  const input = await openWithClock(page, 7);
  await submit(input, '顶针');
  await checkTransmission(page);

  await page.clock.fastForward(150);
  await expect(page.locator('.receiver')).toHaveAttribute('data-phase', 'success');
  await page.locator('#tuner').press('ArrowRight');
  await page.clock.fastForward(200);
  await namedButton(page, '查看原题').press('Enter');

  // The original deadline arrives 400 ms into the manually opened letter.
  const dialog = page.getByRole('dialog');
  await page.clock.fastForward(400);
  await expect(page.locator('.letter[data-printing]')).toBeVisible();
  await expect(dialog).toHaveCount(0);

  await page.clock.fastForward(450);
  await expect(page.locator('.original:not(.printing)')).toBeVisible();
  await page.clock.fastForward(599);
  await expect(dialog).toHaveCount(0);
  await page.clock.fastForward(1);
  await expect(dialog).toContainText('全部 25 道题');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`each reread before completion gets a fresh 600 ms (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await seed(page, savedGame(puzzles.filter((p) => p.id !== 7)));
    const input = await openWithClock(page, 7);
    await submit(input, '顶针');
    if (reducedMotion === 'no-preference') {
      await checkTransmission(page);
      await page.clock.fastForward(420);
      await expect(page.locator('.letter[data-printing]')).toBeVisible();
      await page.clock.fastForward(180);
    }

    const dialog = page.getByRole('dialog');
    // Reopen 100 ms before the previous deadline, then repeat during the new window.
    for (const wait of [500, 300]) {
      await namedButton(page, '返回答题').press('Enter');
      await page.clock.fastForward(wait);
      await namedButton(page, '查看原题').press('Enter');
      await expect(page.locator('.original:not(.printing)')).toBeVisible();
      await page.clock.fastForward(100);
      await expect(dialog).toHaveCount(0);
    }
    await page.clock.fastForward(499);
    await expect(dialog).toHaveCount(0);
    await page.clock.fastForward(1);
    await expect(dialog).toContainText('全部 25 道题');
  });
}

test('leaving the last station during transmission does not block completion', async ({ page }) => {
  await seed(page, savedGame(puzzles.filter((p) => p.id !== 7)));
  const input = await openWithClock(page, 7);
  await submit(input, '顶针');
  await expect(page.locator('.receiver')).toHaveAttribute('data-phase', 'tx');
  await namedButton(page, 'DLC第 01 题').press('Enter');
  await expect(page.getByRole('heading', { name: 'DLC 01' })).toBeVisible();
  await page.clock.fastForward(600);
  await expect(page.getByRole('dialog')).toContainText('全部 25 道题');
});

test('reduced motion skips the reveal but keeps time to read the last letter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, savedGame(puzzles.filter((p) => p.id !== 7)));
  const input = await openWithClock(page, 7);
  await submit(input, '顶针');
  await expect(page.locator('.original:not(.printing)')).toBeVisible();
  const dialog = page.getByRole('dialog');
  await page.clock.fastForward(599);
  await expect(dialog).toHaveCount(0);
  await page.clock.fastForward(1);
  await expect(dialog).toContainText('全部 25 道题');
});

test('narrow main preview can be replayed without changing existing progress or reveal records', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const initial = {
    [key]: JSON.stringify({ version: 1, solved: [2], answers: { 2: '爷爷' } }),
    [seen]: '1',
    [mainSeen]: '1',
    'pqr:fm-radio:reception:v1:2': '3',
  };
  await seed(page, initial);
  await page.goto(radioUrl + '?preview=completion&stage=main#ch-7');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('全部正篇');
  const opening = dialog.locator('.opening-rate');
  await expect(opening).toContainText('正篇开格率');
  await expect(dialog.locator('.bank-rate')).toHaveCount(0);
  await expect(dialog.getByRole('slider', { name: 'DLC逐题开格率' })).toHaveCount(0);
  const initialRate = await opening.innerText();
  await expect(dialog.locator('.completion-close')).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: '继续浏览' }).click();
  await namedButton(page, 'DLC第 01 题').click();
  await page.locator('.knob').click();
  await submit(answerInput(page), '魂斗罗');
  await expect(page.locator('.original')).toBeVisible();
  await namedButton(page, '回看通关').click();
  await expectCompletionMeters(dialog, 1);
  await dialog.getByRole('slider', { name: 'DLC逐题开格率' }).press('Home');
  await expect(dialog.locator('.opening-detail')).toHaveText('DLC 01 · 1 / 15 格 · 6.7%');
  await dialog.getByRole('slider', { name: 'DLC逐题开格率' }).press('ArrowRight');
  await expect(dialog.locator('.opening-detail')).toHaveText('DLC 02 · 尚未解出');
  expect(await opening.innerText()).toBe(initialRate);
  expect(
    await page.evaluate(() =>
      Object.fromEntries(
        Object.entries(localStorage).filter(([key]) => key.startsWith('pqr:fm-radio:')),
      ),
    ),
  ).toEqual(initial);
});

test('letter and unknown preview URLs never open a saved game', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const initial = {
    [key]: JSON.stringify({ version: 1, solved: [19], answers: { 19: '西游记' } }),
    'pqr:fm-radio:resume:v1:2': JSON.stringify({ level: 4, draft: '未发送' }),
    'pqr:fm-radio:reception:v1:2': '4',
  };
  await seed(page, initial);
  await page.goto(radioUrl + '?preview=letter#ch-2');
  await expect(page.locator('.original')).toHaveText(byId(2).question);
  await expect(page.locator('.preview-note')).toContainText('原题面预览');
  await expect(page.locator('.step-count')).toHaveText('0/9');
  await expect(page.locator('.reception, .replay')).toHaveCount(0);
  await expect(page.locator('.bank-count')).toHaveText(['01/18', '7 题']);
  await namedButton(page, '返回答题').click();
  await page.locator('.knob').click();
  await expect(answerInput(page)).toHaveJSProperty('readOnly', true);
  await expect(namedButton(page, '提交答案')).toBeDisabled();
  await namedButton(page, 'DLC第 01 题').click();
  await expect(page.locator('.original')).toHaveText(byId(24).question);
  await expect(page.locator('.bank-count')).toHaveText(['18 题', '01/7']);
  expect(Object.fromEntries(await radioEntries(page))).toEqual(initial);

  await page.goto(radioUrl + '?preview=unknown#ch-2');
  await expectSolved(page, '正篇', 0);
  await expect(answerInput(page)).toHaveValue('');
  await submit(answerInput(page), '爷爷');
  await expectSolved(page, '正篇', 1);
  expect(Object.fromEntries(await radioEntries(page))).toEqual(initial);
});

test('completion preview leaves real progress untouched, storage failure allows play', async ({
  page,
}) => {
  await page.goto(radioUrl + '?preview=completion');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await stored(page, key)).toBeNull();
  expect(await stored(page, seen)).toBeNull();
  await page.evaluate((key) => localStorage.setItem(key, '1'), rulesSeen);
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Storage disabled');
    };
  });
  await page.goto(radioUrl);
  await submit(answerInput(page), '爷爷');
  await expect(page.locator('.warning')).toContainText('无法保存进度');
  await expectSolved(page, '正篇', 1);
});

test('without Web Locks, tabs preserve first solves and announce each milestone only once', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, 'locks');
  });
  await seed(page, {
    ...savedGame(puzzles.filter((p) => !p.dlc && p.id !== 17)),
    [rulesSeen]: '1',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const other = await context.newPage();
  await other.emulateMedia({ reducedMotion: 'reduce' });
  await other.goto(stationUrl(17));
  const otherInput = answerInput(other);
  await otherInput.fill('另一个草稿');
  const preview = await context.newPage();
  await preview.goto(radioUrl + '?preview=screen#ch-17');
  await page.locator('.tuning-scale input').fill('7');
  await submit(answerInput(page), '回文');
  await expectSolved(other, '正篇', 18);
  await expect(otherInput).toHaveValue('另一个草稿');
  await expect(other.locator('.step-count')).toHaveText('0/22');
  await expectSolved(preview, '正篇', 0);
  await other.locator('.tuning-scale input').fill('18');
  await expect(other.locator('.memory-label')).toHaveText('首次答对时已查看 7 种字');
  await expect(page.getByRole('dialog').locator('.opening-count b')).toHaveText('7 / 336');
  await expect(other.getByRole('button', { name: '回看通关' })).toBeVisible();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await other.getByRole('button', { name: '回看通关' }).click();
  await expect(other.locator('.opening-count b')).toHaveText('7 / 336');
  await page.reload();
  await expect(page.locator('.reception strong')).toHaveText('提前 15 格答出');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an unsolved draft is a lower bound when its reading is missing or invalid', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, {
    'pqr:fm-radio:resume:v1:17': JSON.stringify({ level: 12, draft: '回文' }),
    'pqr:fm-radio:reception:v1:17': '999',
    'pqr:fm-radio:resume:v1:2': JSON.stringify({ level: 5, draft: '爷爷' }),
  });
  for (const [id, remaining] of [
    [17, 10],
    [2, 4],
  ]) {
    await page.goto(stationUrl(id));
    await page.locator('.knob').press('Home');
    await page.locator('.send').click();
    await expect(page.locator('.reception strong')).toHaveText('提前 ' + remaining + ' 格答出');
    await page.reload();
    await expect(page.locator('.reception strong')).toHaveText('提前 ' + remaining + ' 格答出');
  }
});

test('a save warning clears only when the affected station and record recover', async ({
  page,
}) => {
  await page.goto(stationUrl(2));
  const draft = 'pqr:fm-radio:resume:v1:2';
  const reading = 'pqr:fm-radio:reception:v1:2';
  await page.evaluate(
    (keys) => {
      const failOnce = new Set(keys);
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (failOnce.delete(key)) throw new Error('Transient write failure');
        write.call(this, key, value);
      };
    },
    [draft, reading],
  );

  const warning = page.getByRole('status').filter({ hasText: '未保存' });
  await answerInput(page).fill('草稿一');
  await expect(warning).toBeVisible();
  expect(await stored(page, draft)).toBeNull();
  await namedButton(page, '正篇第 02 题').click();
  await answerInput(page).fill('另一题的草稿');
  await expect(warning).toBeVisible();
  await namedButton(page, '正篇第 01 题').click();
  await answerInput(page).fill('草稿二');
  await expect(warning).toHaveCount(0);
  expect(await stored(page, draft)).toContain('草稿二');

  // Moving the dial saves both records. A successful draft must not mask a failed reading.
  await page.locator('.knob').click();
  await expect(warning).toBeVisible();
  expect(await stored(page, reading)).toBeNull();
  await answerInput(page).fill('草稿三');
  await expect(warning).toBeVisible();
  await page.locator('.knob').click();
  await expect(warning).toHaveCount(0);
  await expect(page.locator('footer')).toContainText('进度自动保存');
  expect(await stored(page, reading)).toBe('2');
  await page.reload();
  await expect(answerInput(page)).toHaveValue('草稿三');
  await expect(page.locator('.step-count')).toHaveText('2/9');
});

test('blocked draft writes warn immediately and preserve tuning and text in the tab', async ({
  page,
}) => {
  await page.goto(stationUrl(17));
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('pqr:fm-radio:resume:') || k.startsWith('pqr:fm-radio:reception:'))
        throw new Error('blocked');
      write.call(this, k, v);
    };
  });
  await answerInput(page).fill('草稿');
  await expect(page.locator('.warning')).toContainText('未保存');
  await expect(page.locator('footer')).not.toContainText('进度自动保存');
  await page.locator('.tuning-scale input').fill('8');
  await namedButton(page, '正篇第 09 题').click();
  await namedButton(page, '正篇第 08 题').click();
  await expect(answerInput(page)).toHaveValue('草稿');
  await expect(page.locator('.step-count')).toHaveText('8/22');
});
