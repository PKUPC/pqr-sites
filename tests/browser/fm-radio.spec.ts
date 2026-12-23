import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  radioUrl,
  closeRules,
  submit,
  bounds,
  stored,
  radioEntries,
  progress,
  expectSolved,
  stationUrl,
  dialReading,
  answerInput,
  namedButton,
  seed,
} from './radio-helpers';
import AxeBuilder from '@axe-core/playwright';
import { completionSeenKey, progressKey } from '../../src/lib/progress';
import puzzles from '../../src/sites/fm-radio/puzzles.json' with { type: 'json' };

const key = progressKey('fm-radio');
const rulesSeen = 'pqr:fm-radio:rules-seen:v1';

// These gameplay tests start after onboarding. Keep preview storage empty.
test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    if (
      location.pathname === '/fm-radio/' &&
      !new URLSearchParams(location.search).has('preview') &&
      !localStorage.getItem(key)
    ) {
      localStorage.setItem(key, '1');
    }
  }, rulesSeen);
});

const seen = completionSeenKey('fm-radio');
const mainSeen = completionSeenKey('fm-radio:main');
function byId(id: number) {
  return puzzles.find((puzzle) => puzzle.id === id)!;
}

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
  await expect(main.locator('[data-lit]')).toHaveCount(18);
  await expect(dlc).toHaveAttribute('aria-valuemax', '11');
  await expect(dlc).toHaveAttribute('aria-valuenow', String(dlcSolved));
  await expect(dlc.locator('.score-lights i')).toHaveCount(11);
  await expect(dlc.locator('[data-lit]')).toHaveCount(dlcSolved);
  await expect(dlc.locator('.score-reading')).toHaveText(
    dlcSolved === 11 ? '11题' : `${dlcSolved} / 11`,
  );
  await expect(dialog.locator('.score-reading svg')).toHaveCount(dlcSolved === 11 ? 2 : 1);
}

test('preset totals distinguish a finished bank from a partial one without opening the dialog', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?layout=bottom&preview=presets&stage=main#ch-24');
  const banks = page.locator('.preset-deck .bank-meter');
  const dialog = page.getByRole('dialog');
  await expect(banks.locator('.bank-count')).toHaveText(['18题', '0 / 11']);
  await expect(banks.first().locator('.bank-count svg')).toBeVisible();
  await expect(banks.last().locator('.bank-count svg')).toHaveCount(0);
  await expect(dialog).not.toBeVisible();
  await submit(answerInput(page, 24), [byId(24).answers].flat()[0]);
  await expect(banks.last().locator('progress')).toHaveJSProperty('value', 1);
  await expect(banks.last().locator('.bank-count')).toHaveText('1 / 11');

  await page.goto(radioUrl + '?layout=bottom&preview=presets#ch-24');
  await expect(banks.locator('.bank-count')).toHaveText(['18题', '11题']);
  await expect(dialog).not.toBeVisible();
  const replay = banks.last().getByRole('button');
  await replay.click();
  await expectCompletionMeters(dialog, 11);
  await page.keyboard.press('Escape');
  await expect(replay).toBeFocused();
  expect(await radioEntries(page)).toEqual([]);
});

test('restore a draft at its own notch and save a correct transmission before the reply', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(stationUrl(17));
  const input = answerInput(page, 17);
  const scale = page.getByRole('slider', { name: '调谐刻度' });
  await scale.fill('12');
  await scale.fill('7');
  await input.fill('暂存的猜想');
  await page.reload();
  await expect(input).toHaveValue('暂存的猜想');
  await expect(scale).toHaveValue('7');
  await expect(page.locator('.memory-label')).toHaveText('最远 12 格');
  await input.fill('回文');
  const saved = await input.evaluate((el, key) => {
    (el as HTMLInputElement).form!.requestSubmit();
    return JSON.parse(localStorage.getItem(key)!).answers[17];
  }, key);
  expect(saved).toBe('回文');
  await page.reload();
  await expect(input).toHaveValue('回文');
  await expect(page.locator('.reception')).toContainText('提前 10 格猜中');
  await page.locator('.recall').click();
  await expect(scale).toHaveValue('7');
  expect(await dialReading(page, 17)).toBe('12');
});

test('the mobile deck returns to the only author match and to the active key', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(stationUrl(2));
  const deck = page.locator('.preset-deck');
  await expect(page.locator('.masthead .brand')).toContainText('第 6 期');
  await expect(page.locator('.bank-jump,.panel-picker,#puzzle-sort')).toHaveCount(0);
  const glass = page.locator('#broadcast');
  await expect(glass).toHaveCSS('height', '320px');
  await expect(page.locator('.dial')).toHaveCSS('width', '144px');
  const labelCenters = await page.locator('.station-controls button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const label = Array.from(button.childNodes).find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      )!;
      const range = document.createRange();
      range.selectNodeContents(label);
      const box = range.getBoundingClientRect();
      return box.x + box.width / 2;
    }),
  );
  expect(labelCenters).toHaveLength(3);
  expect(Math.max(...labelCenters) - Math.min(...labelCenters)).toBeLessThan(1);
  await deck.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.locator('#author-filter').selectOption('浅眠');
  await expect(page.locator('#channel')).toHaveText('正篇 08');
  await expect(glass).toBeInViewport({ ratio: 1 });
  await answerInput(page, 17).fill('草稿');
  await page.locator('.knob').click();
  await deck.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect(glass).not.toBeInViewport();
  await namedButton(page, '正篇第 08 题').click();
  await expect(glass).toBeInViewport({ ratio: 1 });
  await expect(answerInput(page, 17)).toHaveValue('草稿');
  await expect(page.locator('.step-count')).toHaveText('1/22');
});

test('unsolved scanning follows the original station order within the author filter', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(2));
  const first = answerInput(page, 2);
  await submit(first, '爷爷');
  await expect(page.locator('.lookup-tip')).toHaveText('点波形查字');
  const filter = namedButton(page, '只看未解');
  await filter.click();
  await expect(page.locator('#channel')).toHaveText('正篇 02');
  await expect(page.locator('.key-slot')).toHaveCount(1);
  await namedButton(page, '上一未解').click();
  await expect(page.locator('#channel')).toHaveText('DLC 11');
  await namedButton(page, '下一未解').click();
  await expect(page.locator('#channel')).toHaveText('正篇 02');
  await expect(page.locator('#puzzle-sort')).toHaveCount(0);
  await page.locator('#author-filter').selectOption('Xqbk');
  await expect(page.locator('.keys button')).toHaveText(['05', '07']);
  await expect(page.locator('#channel')).toHaveText('DLC 05');
  await submit(answerInput(page, 26), [byId(26).answers].flat()[0]);
  await expect(page.locator('.original')).toBeVisible();
  await namedButton(page, '下一未解').click();
  await expect(page.locator('#channel')).toHaveText('DLC 07');
  await expect(page.locator('.keys button')).toHaveCount(1);
  await page.locator('#author-filter').selectOption('Gary');
  await expect(filter).toBeDisabled();
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
  await expect(first).toHaveValue('爷爷');
});

test('the hidden station decodes its call sign without touching progress or the current draft', async ({
  page,
}) => {
  await page.goto(stationUrl(13));
  await page.locator('.knob').click();
  const input = answerInput(page, 13);
  await input.fill('未发送');
  const read = () => page.evaluate(() => Object.entries(localStorage));
  const before = await read();
  const title = page.getByRole('button', { name: '调频广播', exact: true });
  for (let i = 0; i < 3; i++) await title.press('Enter');
  const dial = page.getByRole('dialog', { name: '零号电台' });
  await expect(dial).toBeVisible();
  await expect(dial.getByRole('button', { name: '电台音效' })).toHaveCount(0);
  for (let i = 1; i <= 3; i++)
    await dial.getByRole('button', { name: '解码第 ' + i + ' 组信号' }).press('Space');
  await expect(dial.locator('.night-keys button')).toHaveText(['P', 'Q', 'R']);
  await expect(dial.getByRole('button', { disabled: true })).toHaveCount(3);
  await expect(dial).toContainText('今晚的星光');
  await page.keyboard.press('Escape');
  await expect(title).toBeFocused();
  await expect(input).toHaveValue('未发送');
  await expect(page.locator('.step-count')).toHaveText('1/21');
  expect(await read()).toEqual(before);
});

test('the sunset dial numbers both banks from 01 and saves them independently', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(7));
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'dial');
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'sunset');
  await expect(page.getByRole('group', { name: '机身配色' })).toHaveCount(0);
  const main = progress(page, '正篇');
  const dlc = progress(page, 'DLC');
  await expect(page.locator('#channel')).toHaveText('正篇 18');
  await namedButton(page, '下一台').click();
  await expect(page).toHaveURL(stationUrl(24));
  await expect(page.locator('#channel')).toHaveText('DLC 01');
  await page.locator('.knob').click();
  await expect(page.locator('.graduations [data-cursor]')).toHaveText('01');
  const input = page.getByRole('textbox', { name: 'DLC第 1 题答案' });
  await submit(input, [byId(24).answers].flat()[0]);
  await expect(dlc).toHaveJSProperty('value', 1);
  await expect(main).toHaveJSProperty('value', 0);
  await namedButton(page, 'DLC第 11 题').click();
  await namedButton(page, '下一台').click();
  await expect(page.locator('#channel')).toHaveText('正篇 01');
  await expect(page.locator('.response input')).toHaveValue('');
  await submit(answerInput(page, 2), '爷爷');
  await page.reload();
  await expect(main).toHaveJSProperty('value', 1);
  await expect(dlc).toHaveJSProperty('value', 1);
  await page.locator('#author-filter').selectOption('小绿草');
  await expect(namedButton(page, 'DLC第 01 题，已解')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#channel')).toHaveText('DLC 01');
  await expect(main).toHaveJSProperty('max', 18);
  await expect(dlc).toHaveJSProperty('max', 11);
});

test('the archive, static metadata and graphics point to the same episode', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: /第 6 期.*调频广播/ });
  await expect(link).toHaveAttribute('href', radioUrl);
  await link.click();
  await expect(page.getByRole('heading', { name: '调频广播' })).toBeVisible();
  const response = await request.get(radioUrl);
  const html = await response.text();
  expect(html).toContain('18 道正篇和 11 道 DLC');
  expect(html).toContain('rel="canonical" href="https://pqr.pkupuzzle.art/fm-radio/"');
  expect(html).toContain(
    'property="og:image" content="https://pqr.pkupuzzle.art/fm-radio/og-image.png"',
  );
  for (const name of ['og-image.png', 'favicon.ico', 'apple-touch-icon.png', 'favicon.png']) {
    expect((await request.get(radioUrl + name)).ok()).toBe(true);
  }
  await page.getByRole('link', { name: '返回存档' }).click();
  await expect(link).toBeVisible();
});

test('each click reveals one distinct character, keyboard and channel changes keep independent drafts', async ({
  page,
}) => {
  await page.goto(radioUrl);
  const knob = page.locator('.knob');
  await expect(namedButton(page, '正篇第 01 题')).toHaveAttribute('aria-current', 'true');
  const input = answerInput(page, 2);
  await expect(page.locator('.difficulty')).toHaveText('难度 1');
  await expect(page.locator('.run:empty')).toHaveCount(9);
  await expect(page.locator('.runs')).toHaveText(['', '', '']);
  await expect(page.locator('.run')).toHaveCount(9);
  await expect(page.locator('.band-labels span')).toHaveText(['4×2', '2×2', '1×5']);
  await expect(page.locator('.station-note')).toHaveCount(0);
  await expect(page.locator('.ratio .sr-only')).toHaveText(['4 × 2', '2 × 2', '1 × 5']);
  await expect(page.locator('.band b, .original')).toHaveCount(0);
  await knob.click();
  await expect(page.locator('.run:empty')).toHaveCount(8);
  await expect(page.locator('.decode-key, .station-note')).toHaveCount(0);
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸']);
  await knob.press('ArrowRight');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈']);
  await page.locator('button.run').click();
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈', '是是']);
  await knob.press('ArrowLeft');
  await expect(page.locator('.steps')).toHaveText('解码 2/9');
  await input.fill('还没想好');
  await namedButton(page, '下一台').click();
  await expect(namedButton(page, '下一台')).toBeFocused();
  await expect(answerInput(page, 19)).toHaveValue('');
  await expect(page.locator('.ratio')).toHaveCount(2);
  await namedButton(page, '上一台').press('Enter');
  await expect(input).toHaveValue('还没想好');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈']);
  await knob.press('ArrowLeft');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸']);
  await knob.press('End');
  await expect(page.locator('.band b')).toHaveCount(3);
  await expect(page.locator('.original')).toHaveCount(0);
  await knob.click();
  await expect(page.locator('.steps')).toHaveText('解码 9/9');
  await expect(page.locator('.band b')).toHaveCount(3);
  await expect(page.locator('.fine,.instruction')).toHaveCount(0);
  await knob.press('ArrowLeft');
  await expect(page.locator('.steps')).toHaveText('解码 8/9');
  await knob.press('Home');
  await expect(page.locator('.band b')).toHaveCount(0);
  await expect(page.locator('.ratio')).toHaveCount(3);
});

test('tuning scale and knob stay in sync with a fixed screen', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(stationUrl(5));
  const scale = page.getByRole('slider', { name: '调谐刻度' });
  const knob = page.locator('.knob');
  const screen = page.locator('.screen');
  await expect(scale).toHaveValue('0');
  await expect(namedButton(page, '电台来信')).toBeDisabled();
  const physicalControls = () => bounds(page, '.knob,.response input,.recall,.skip,.send');
  const before = await physicalControls();
  await scale.press('ArrowRight');
  await expect(screen.locator('.band b')).toHaveText(['清清']);
  await knob.click();
  await expect(scale).toHaveValue('2');
  await scale.press('End');
  await expect(page.locator('.steps')).toHaveText('解码 11/11');
  await expect(screen.getByRole('button')).toHaveCount(0);
  await submit(answerInput(page, 5), '李清照');
  await expect(scale).toBeDisabled();
  await expect(page.locator('.recall')).toBeEnabled();
  await expect(page.locator('.original')).toHaveText(byId(5).question);
  await expect(page.locator('.reception')).toContainText('全部解码');
  expect(await physicalControls()).toEqual(before);
});

test('tuning, rewinding and feedback keep the same screen positions on the long third band', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(stationUrl(6));
  const knob = page.locator('.knob');
  const input = page.locator('.response input');
  const track = page.locator('.scale-track');
  await expect(knob).toBeVisible();
  const rail = await track.boundingBox();
  await knob.press('ArrowRight');
  const positions = () => bounds(page, '.band, .run, .steps, .scale-track, .knob, .send');
  const initial = await positions();
  expect(await track.boundingBox()).toEqual(rail);
  await expect(page.locator('.run')).toHaveCount(24);
  await expect(page.locator('.run:empty')).toHaveCount(23);
  await expect(page.locator('.run[aria-hidden]')).toHaveCount(22);
  await expect(page.getByRole('button', { name: /点亮下一组/ })).toHaveCount(1);
  await expect(page.locator('.lines')).not.toContainText('合体');
  await expect(page.locator('.decode-key')).toHaveCount(0);
  await knob.press('End');
  await expect(page.locator('.steps')).toHaveText('解码 24/24');
  await expect(page.locator('.lines')).toContainText('合体');
  expect(await positions()).toEqual(initial);
  await knob.press('ArrowLeft');
  await expect(page.locator('.memory-label')).toHaveText('最远 24 格');
  expect(await positions()).toEqual(initial);
  await input.press('Enter');
  await expect(page.locator('.verdict')).toHaveText('请输入答案。');
  expect(await positions()).toEqual(initial);
  await knob.press('Home');
  expect(await track.boundingBox()).toEqual(rail);
  await page.evaluate(() => window.scrollTo(0, 100));
  const top = await page.evaluate(() => window.scrollY);
  await namedButton(page, '下一台').click();
  expect(await page.evaluate(() => window.scrollY)).toBe(top);
});

test('the waveform follows the spectrum and the first solve keeps the furthest reveal', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const peaks = page.locator('.scale-track [data-frequency] path:not(.divider)');
  await expect(peaks).toHaveCount(22);
  await expect(page.locator('.scale-track [data-frequency="2"] path:not(.divider)')).toHaveCount(
    12,
  );
  const track = page.locator('.scale-track');
  const box = (await track.boundingBox())!;
  const move = (step: number, deltaY = 0) =>
    page.mouse.move(box.x + (box.width * step) / 22, box.y + box.height / 2 + deltaY);
  const readPeak = () => dialReading(page, 17);
  await page.mouse.click(box.x + (box.width * 19) / 22, box.y + box.height / 2);
  await expect(page.locator('.tuning-note')).toHaveText('左右拖动选格，上下滑出取消');
  await expect(page.locator('.steps')).toHaveText('解码 0/22');
  await move(0);
  await page.mouse.down();
  await move(20);
  await expect(page.locator('.tuning-note')).toContainText('20/22');
  await expect(page.locator('.band b')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(track.locator('.target')).toHaveCount(0);
  await move(0);
  await page.mouse.down();
  await move(15, -90);
  await page.mouse.up();
  expect(await readPeak()).toBeNull();
  await move(0);
  await page.mouse.down();
  await move(21);
  await move(12);
  await expect(page.locator('.tuning-note')).toContainText('12/22');
  await expect(page.locator('.steps')).toHaveText('解码 0/22');
  expect(await readPeak()).toBeNull();
  await page.mouse.up();
  await expect(page.locator('.steps')).toHaveText('解码 12/22');
  expect(await readPeak()).toBe('12');
  await expect(page.locator('.scale-track [data-lit]')).toHaveCount(12);
  await expect(page.locator('.band [data-latest]')).toHaveText('岛岛');
  await expect(page.locator('.band .ratio .sr-only')).toHaveText(['2 × 12', '1 × 10']);
  await expect(page.locator('.band-labels [data-active]')).toHaveText('2×12');
  await expect(track.locator('.memory-pin')).toHaveCount(0);
  await move(12);
  await page.mouse.down();
  await move(7);
  await page.mouse.up();
  await expect(page.locator('.steps')).toHaveText('解码 7/22');
  await expect(page.locator('.memory-label')).toHaveText('最远 12 格');
  await expect(page.locator('.tuning-note')).not.toContainText('提前');
  await expect(track.locator('[data-seen]')).toHaveCount(5);
  await expect(track.locator('[data-lit]')).toHaveCount(7);
  const pin = (await track.locator('.memory-pin').boundingBox())!;
  expect(Math.abs(pin.x - box.x - (box.width * 12) / 22)).toBeLessThan(1);
  await page.locator('.knob').press('Home');
  await expect(page.locator('.band b')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.memory-label')).toHaveText('最远 12 格');
  const input = answerInput(page, 17);
  await submit(input, '回文');
  const receipt = page.locator('.reception');
  await expect(receipt.locator('strong')).toHaveText('提前 10 格猜中');
  await expect(receipt.locator('.sr-only')).toHaveText('首次答对时已看 12/22');
  await expect(page.locator('.original')).toBeVisible();
  await page.locator('.knob').press('End');
  await expect(page.locator('.memory-label')).toHaveText('首次答对 12 格');
  await submit(input, '回文句');
  await page.reload();
  await expect(receipt).toContainText('提前 10 格猜中');
  await expectSolved(page, '正篇', 1);
});

test('accepts alternate answers and keeps the official answer and station note in the reply', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(stationUrl(3));
  const input = page.locator('.response input');
  await submit(input, '秋季');
  await expect(page.locator('.verdict')).toHaveText('解码失败');
  await page.locator('.knob').click();
  await expect(page.locator('.verdict, .station-note')).toHaveCount(0);
  await expect(input).toHaveValue('秋季');
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await submit(input, '春季');
  await expect(page.locator('.reference strong')).toHaveText('春天');
  await expect(page.locator('.station-note')).toContainText('立春和春分');
  await page.locator('.recall').click();
  await expect(page.locator('.station-note')).toHaveCount(0);
  await page.locator('.recall').click();
  await expect(page.locator('.station-note')).toContainText('立春和春分');
  await page.goto(stationUrl(11));
  await expect(answerInput(page, 11)).toBeVisible();
  await expect(page.locator('.decode-key')).toHaveCount(0);
  await submit(input, '山西和山东');
  await expect(page.locator('.reference strong')).toHaveText('山东和山西');
  await page.reload();
  await expect(input).toHaveValue('山西和山东');
  await expect(page.locator('.station-note')).toContainText('河北');
  await expectSolved(page, '正篇', 2);
});

test('desk and bottom arrangements share the live response, decoding position and highlights', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const radio = page.locator('.radio');
  const bank = page.locator('.channels');
  const entry = answerInput(page, 17);
  const side = namedButton(page, '选台键放右侧');
  const bottom = namedButton(page, '选台键放底部');
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  const box = (await radio.boundingBox())!;
  expect((await bank.boundingBox())!.x).toBeGreaterThanOrEqual(box.x + box.width - 1);
  await page.locator('.knob').click();
  await entry.fill('回文');
  await bottom.click();
  await expect(page).toHaveURL(radioUrl + '?layout=bottom#ch-17');
  const stacked = (await radio.boundingBox())!;
  expect((await bank.boundingBox())!.y).toBeGreaterThanOrEqual(stacked.y + stacked.height - 10);
  await expect(entry).toHaveValue('回文');
  await expect(page.locator('.steps')).toHaveText('解码 1/22');
  await expect(page.locator('.band-pick')).toHaveCount(0);
  await entry.press('Enter');
  await expect(page.locator('.original')).toBeVisible();
  await expect(page.locator('.reception strong')).toHaveText('提前 21 格猜中');
  await side.click();
  await expect(page).toHaveURL(stationUrl(17));
  expect((await page.locator('.reference').boundingBox())!.y).toBeLessThan(
    (await page.locator('.original').boundingBox())!.y,
  );
  const before = await page.locator('.original').boundingBox();
  const once = namedButton(page, '高亮出现 1 次的 10 种字');
  const twice = namedButton(page, '高亮出现 2 次的 12 种字');
  await once.click();
  const lit = page.locator('.original [data-match]');
  await expect(lit).toHaveCount(10);
  expect((await lit.allTextContents()).join('')).toBe('水松木这些是什么句子');
  await twice.press('Enter');
  await expect(once).toHaveAttribute('aria-pressed', 'false');
  await expect(lit).toHaveCount(24);
  await twice.press('Space');
  await expect(lit).toHaveCount(0);
  expect(await page.locator('.original').boundingBox()).toEqual(before);
  const key = namedButton(page, '正篇第 08 题，已解');
  const keyBefore = await key.boundingBox();
  await page.locator('#author-filter').selectOption('浅眠');
  expect(await key.boundingBox()).toEqual(keyBefore);
  await expect(page.locator('.keys button')).toHaveCount(1);
  await expect(page.locator('.key-slot')).toHaveCount(28);
  await page.locator('.recall').click();
  await expect(page.locator('.steps')).toHaveText('解码 1/22');
  await expectSolved(page, '正篇', 1);
});

test('the station reply fits an 899px panel and the three mirror lines share a centre', async ({
  page,
}) => {
  await page.setViewportSize({ width: 899, height: 781 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const glass = page.locator('.screen');
  const panel = await glass.boundingBox();
  const dial = await page.locator('.knob').boundingBox();
  const input = answerInput(page, 17);
  await submit(input, '回文');
  await expect(page.locator('.reference strong')).toHaveText('回文句 / 回文');
  await expect(page.locator('.original')).toHaveText(byId(17).question);
  await expect(page.locator('.station-note p')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.reference > svg')).toBeVisible();
  await expect(page.locator('.frequency-lookup')).toBeVisible();
  await expect(page.locator('.placement')).toBeVisible();
  expect(await glass.boundingBox()).toEqual(panel);
  expect(await page.locator('.knob').boundingBox()).toEqual(dial);
  const pivots = page.locator('.glyph[data-pivot]');
  await expect(pivots).toHaveText(['水', '松', '木']);
  const positions = await pivots.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().left),
  );
  expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(1);
  const note = page.locator('.station-note');
  const original = page.locator('.original');
  const answer = (await page.locator('.reference strong').boundingBox())!;
  expect(answer.y + answer.height).toBeLessThan((await original.boundingBox())!.y);
  for (const width of [800, 899, 1023, 1024]) {
    await page.setViewportSize({ width, height: 781 });
    const title = await page.locator('.nameplate h1').boundingBox();
    expect(title!.height).toBeLessThanOrEqual(
      (await page.locator('.nameplate').boundingBox())!.height,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await expect(page.locator('.transmission')).not.toHaveAttribute('data-more', /.+/);
  }
  await page.setViewportSize({ width: 899, height: 781 });
  await namedButton(page, '选台键放底部').click();
  expect((await original.boundingBox())!.x + (await original.boundingBox())!.width).toBeLessThan(
    (await note.boundingBox())!.x,
  );
  await expect(input).toHaveValue('回文');
});

// Use the same clock for normal, retry and final-answer transmissions.
async function openWithClock(page: Page, id: number) {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
  await page.goto(id === 2 ? radioUrl : stationUrl(id));
  const input = answerInput(page, id);
  await expect(input).toBeVisible();
  await page.clock.pauseAt(new Date('2026-01-01T10:05:00'));
  return input;
}

async function checkTransmission(page: Page, send = 320, check = 170) {
  const receiver = page.locator('.receiver');
  for (const [phase, ms] of [
    ['tx', send],
    ['checking', check],
    ['rx', send],
  ] as const) {
    await expect(receiver).toHaveAttribute('data-phase', phase);
    await page.clock.fastForward(ms);
  }
}

test('retries keep the transmission stages but no longer repeat the full wait', async ({
  page,
}) => {
  const input = await openWithClock(page, 2);
  await submit(input, '错');
  await checkTransmission(page);
  await expect(page.locator('.verdict')).toHaveText('解码失败');
  await submit(input, '爷爷');
  await checkTransmission(page, 170, 90);
  await expect(page.locator('.verdict')).toHaveText('解码成功');
  await expect(page.locator('.reception strong')).toHaveText('仅凭频谱');
});

test('all seven decoded bands fit a phone and long replies scroll inside the display', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(26));
  const knob = page.locator('.knob');
  const before = await knob.boundingBox();
  await knob.press('End');
  const program = page.locator('.program');
  await expect(program.locator('.band')).toHaveCount(7);
  await expect(program.locator('.band').first()).toBeInViewport({ ratio: 1 });
  await expect(program.locator('.band').last()).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.screen button')).toHaveCount(0);
  expect(await knob.boundingBox()).toEqual(before);

  await knob.press('Home');
  await knob.press('ArrowRight');
  await answerInput(page, 26).fill('季姬击鸡记');
  await page.locator('.send').click();
  const display = page.locator('.transmission');
  await expect(display).toHaveAttribute('data-more', 'below');
  const fixed = () =>
    bounds(page, '.readout, .reference strong, .frequency-lookup, .author, .reception');
  const beforeScroll = await fixed();
  await expect(page.locator('.reference strong')).toHaveText('季姬击鸡记');
  await program.focus();
  const pageY = await page.evaluate(() => window.scrollY);
  await program.press('End');
  await expect(display).toHaveAttribute('data-more', 'above');
  await expect(program.locator('.station-note')).toBeInViewport();
  expect(await fixed()).toEqual(beforeScroll);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageY);
  await page.setViewportSize({ width: 390, height: 790 });
  await expect.poll(() => program.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await program.press('Home');
  await expect(display).toHaveAttribute('data-more', 'below');
  await page.setViewportSize({ width: 390, height: 844 });
  await namedButton(page, '返回频谱').click();
  await expect(page.getByRole('slider', { name: '调谐刻度' })).toHaveValue('1');
  expect(await knob.boundingBox()).toEqual(before);
});

test('mouse drags on a horizontal diameter keep single-step control', async ({ page }) => {
  await page.goto(stationUrl(7));
  const knob = page.locator('.knob');
  const box = (await knob.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const steps = page.locator('.step-count');
  const reading = () => dialReading(page, 7);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 77, y);
  await expect(page.locator('.knob-face')).toHaveAttribute('data-level', '01');
  await expect(steps).toHaveText('0/41');
  await expect(page.locator('.band b')).toHaveCount(0);
  await page.mouse.move(x, y);
  await page.mouse.up();
  await expect(steps).toHaveText('0/41');
  expect(await reading()).toBeNull();
  await page.mouse.move(x - box.width * 0.4, y);
  await page.mouse.down();
  await page.mouse.move(x + 77, y, { steps: 5 });
  await page.mouse.up();
  await expect(steps).toHaveText('1/41');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(steps).toHaveText('1/41');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y);
  await page.mouse.up();
  await expect(steps).toHaveText('0/41');
  expect(await reading()).toBe('1');
  await knob.click();
  await expect(steps).toHaveText('1/41');
});

test('the outer ring tracks the hand directly and reverses immediately after extra turns', async ({
  page,
}) => {
  await page.goto(stationUrl(7));
  const box = (await page.locator('.dial').boundingBox())!;
  const face = page.locator('.knob-face');
  const move = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return page.mouse.move(
      box.x + box.width * (0.5 + 0.44 * Math.cos(angle)),
      box.y + box.height * (0.5 + 0.44 * Math.sin(angle)),
    );
  };
  const reading = () => dialReading(page, 7);
  await move(170);
  await page.mouse.down();
  await move(215);
  await move(260);
  await expect(face).toHaveAttribute('data-level', '15');
  const pointer = await face.locator('i').evaluate((el) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
  });
  expect(Math.abs(pointer - (-125 + 90))).toBeLessThan(1.5);
  for (let i = 3; i <= 16; i++) await move(170 + i * 45);
  await expect(face).toHaveAttribute('data-level', '41');
  await move(164);
  await expect(face).toHaveAttribute('data-level', '40');
  await expect(page.locator('.step-count')).toHaveText('0/41');
  await expect(page.locator('.band b')).toHaveCount(0);
  expect(await reading()).toBeNull();
  await page.mouse.up();
  await expect(page.locator('.step-count')).toHaveText('40/41');
  expect(await reading()).toBe('40');
});

test('a touch swipe previews one notch and a turn or waveform drag tunes on release', async ({
  browserName,
  browser,
}) => {
  test.skip(browserName !== 'chromium', 'Continuous touch input uses the Chromium protocol.');
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await page.goto(stationUrl(7));
    await closeRules(page);
    const knob = (await page.locator('.knob').boundingBox())!;
    const x = knob.x + knob.width / 2;
    const y = knob.y + knob.height / 2;
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
      left = x,
      top = y,
    ) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: left, y: top, id: 1 }],
      });
    const reading = () => dialReading(page, 7);
    const steps = page.locator('.step-count');
    await touch('touchStart');
    await touch('touchMove', x + 77);
    await expect(page.locator('.knob-face')).toHaveAttribute('data-level', '01');
    await expect(steps).toHaveText('0/41');
    await expect(page.locator('.band b')).toHaveCount(0);
    await touch('touchMove', x);
    await touch('touchEnd');
    await expect(steps).toHaveText('0/41');
    expect(await reading()).toBeNull();
    await touch('touchStart');
    await touch('touchMove', x + 77);
    await touch('touchEnd');
    await expect(steps).toHaveText('1/41');
    await touch('touchStart');
    await touch('touchMove', x + 64);
    await touch('touchCancel');
    await touch('touchStart');
    await touch('touchMove', x - 55);
    await touch('touchEnd');
    await expect(steps).toHaveText('0/41');
    expect(await reading()).toBe('1');
    const r = knob.width * 0.42;
    await touch('touchStart', x + r, y);
    for (let i = 1; i <= 2; i++) {
      const angle = (Math.PI * i) / 4;
      await touch('touchMove', x + r * Math.cos(angle), y + r * Math.sin(angle));
    }
    await expect(page.locator('.knob-face')).toHaveAttribute('data-level', '15');
    await expect(page.locator('.knob-face i')).toHaveCSS('transition-duration', '0s');
    await expect(steps).toHaveText('0/41');
    expect(await reading()).toBe('1');
    await touch('touchEnd');
    await expect(steps).toHaveText('15/41');
    const box = (await page.locator('.scale-track').boundingBox())!;
    const mid = box.y + box.height / 2;
    await touch('touchStart', box.x + 1, mid);
    await touch('touchMove', box.x + (box.width * 33) / 41, mid);
    await expect(steps).toHaveText('15/41');
    expect(await reading()).toBe('15');
    await touch('touchEnd');
    await expect(steps).toHaveText('33/41');
    expect(await reading()).toBe('33');
  } finally {
    await context.close();
  }
});

test('sending keeps the tuned grid visible until the station opens the solution automatically', async ({
  page,
}) => {
  const input = await openWithClock(page, 1);
  const receiver = page.locator('.receiver');
  const lamp = (mode: string) => page.locator(`.lamps [data-lit="${mode}"]`);
  await expect(namedButton(page, '电台音效')).toHaveCount(0);
  await page.locator('.knob').click();
  await page.locator('.knob').click();
  const controls = () => bounds(page, '.screen,.knob,.send,.recall,.response input,.skip');
  const idle = await controls();
  const rail = await page.locator('.scale-track').boundingBox();
  await input.fill('镜音连');
  const grid = page.locator('.lines');
  const lines = await grid.innerText();
  const next = page.locator('button.run');
  const positions = () => bounds(page, '.band, .run, .readout, .needle');
  const fixed = await positions();
  const staysOnGrid = async () => {
    await expect(page).toHaveURL(stationUrl(1));
    await expect(grid).toBeVisible();
    await expect(page.locator('.program')).not.toHaveAttribute('aria-hidden', 'true');
    expect(await grid.innerText()).toEqual(lines);
    await expect(page.locator('.step-count')).toHaveText(
      '2/' + (await page.locator('.tuning-scale input').getAttribute('max')),
    );
    expect(await positions()).toEqual(fixed);
    await expect(page.locator('.original,.reference,.radio-link')).toHaveCount(0);
  };
  await input.press('Enter');
  await expect(receiver).toHaveAttribute('data-phase', 'tx');
  expect(await controls()).toEqual(idle);
  expect(await page.locator('.scale-track').boundingBox()).toEqual(rail);
  await expect(lamp('tx')).toBeVisible();
  await staysOnGrid();
  await expect(input).toHaveValue('镜音连');
  await expect(next).toBeDisabled();
  await expect(page.locator('.dial-rule i')).toBeVisible();
  await expect(input).toHaveJSProperty('readOnly', true);
  await expect(page.locator('.send')).toBeDisabled();
  await expect(page.locator('.knob')).toBeDisabled();
  await page.clock.fastForward(250);
  await input.press('Enter');
  await page.clock.fastForward(70);
  await expect(receiver).toHaveAttribute('data-phase', 'checking');
  expect(await controls()).toEqual(idle);
  await staysOnGrid();
  expect(await page.locator('.scale-track').boundingBox()).toEqual(rail);
  await expect(page.locator('.verdict')).toHaveText('电台核对中');
  await page.clock.fastForward(170);
  await expect(receiver).toHaveAttribute('data-phase', 'rx');
  expect(await controls()).toEqual(idle);
  expect(await page.locator('.scale-track').boundingBox()).toEqual(rail);
  await expect(lamp('rx')).toBeVisible();
  await staysOnGrid();
  await expect(page.locator('.original, .reference')).toHaveCount(0);
  await expect(page.locator('.recall')).toBeDisabled();
  await expectSolved(page, '正篇', 0);
  await page.clock.fastForward(320);
  await expect(page.locator('.verdict')).toHaveText('解码成功');
  await staysOnGrid();
  await expect(next).toBeEnabled();
  await expect(input).toBeFocused();
  await expect(page.locator('.send')).toBeDisabled();
  await input.press('Enter');
  await expect(receiver).toHaveAttribute('data-phase', 'success');
  await expect(page.locator('.lookup-tip')).toHaveCount(0);
  await page.clock.fastForward(430);
  await expect(page.locator('.lookup-tip')).toBeVisible();
  await expect(page.locator('.original.printing')).toHaveText(byId(1).question);
  const post = await page.locator('.letter').boundingBox();
  const answerBox = await page.locator('.reference strong').boundingBox();
  await expect(page.locator('.station-note')).not.toBeVisible();
  await page.clock.fastForward(900);
  await expect(page.locator('.station-note')).toBeVisible();
  expect(await page.locator('.reference strong').boundingBox()).toEqual(answerBox);
  expect(await page.locator('.letter').boundingBox()).toEqual(post);
  expect(await controls()).toEqual(idle);
  await expect(page.locator('.channel-status')).toHaveText('电台来信');
  await expect(page.locator('.send')).toBeDisabled();
  await expect(page.locator('.original')).toHaveText(byId(1).question);
  await expectSolved(page, '正篇', 1);
  await namedButton(page, '返回频谱').press('Enter');
  await expect(page.locator('.band b')).toHaveText(['音音音音', '歌歌']);
  await expect(page.locator('.original, .reference')).toHaveCount(0);
  await namedButton(page, '重读来信').press('Space');
  await expect(page.locator('.original')).toHaveText(byId(1).question);
  await expect(page.locator('.radio-link')).toHaveCount(0);
});

test('changing channels during a broadcast never delivers an answer to another channel', async ({
  page,
}) => {
  const input = await openWithClock(page, 1);
  await submit(input, '镜音连');
  await expect(page.locator('.reply')).toHaveText('电台核对中');
  await expect(page.locator('.original,.reference,.radio-link')).toHaveCount(0);
  await namedButton(page, '下一台').click();
  await page.clock.fastForward(3000);
  await expect(answerInput(page, 6)).toHaveValue('');
  await expect(page.locator('.radio-link, .reference, .original')).toHaveCount(0);
  await expectSolved(page, '正篇', 1);
  await namedButton(page, '上一台').click();
  await expect(page.locator('.original')).toHaveText(byId(1).question);
});

test('answer early, retry, switch original, accept aliases and restore the successful text', async ({
  page,
}) => {
  await page.goto(stationUrl(7));
  const input = answerInput(page, 7);
  const confirmation = page.locator('.screen #confirmation');
  await expect(confirmation.locator('.reference')).toHaveCount(0);
  const radio = page.locator('.radio');
  const height = await radio.evaluate((node) => node.getBoundingClientRect().height);
  await input.press('Enter');
  await expect(confirmation.locator('.verdict')).toHaveText('请输入答案。');
  await expect(page.getByText('请输入答案。', { exact: true })).toHaveCount(1);
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-describedby', 'confirmation');
  await expect(page.locator('.radio-link')).toHaveCount(0);
  expect(await radio.evaluate((node) => node.getBoundingClientRect().height)).toBe(height);
  await input.fill('错误');
  await expect(confirmation.locator('.verdict')).toHaveCount(0);
  await input.press('Enter');
  await expect(confirmation.locator('.verdict')).toHaveText('解码失败');
  await expect(input).toHaveValue('错误');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.recall')).toBeDisabled();
  await expect(page.locator('.original')).toHaveCount(0);
  await submit(input, '顶真');
  await expect(page.locator('.original')).toBeVisible();
  await expect(confirmation.locator('.reference')).toHaveText('本题的正确答案是：顶针 / 顶真');
  await expect(input).toHaveAttribute('aria-describedby', 'confirmation');
  await expect(page.locator('.scale-track .wave')).toHaveCount(1);
  await expect(page.locator('.band-pick')).toHaveCount(byId(7).spectrum.length);
  await expect(page.locator('.original')).toHaveText(byId(7).question);
  await namedButton(page, '返回频谱').click();
  await expect(page.locator('.ratio')).toHaveCount(3);
  await expect(confirmation.locator('.reference')).toHaveCount(0);
  await namedButton(page, '重读来信').click();
  await expect(confirmation.locator('.reference')).toBeVisible();
  await input.fill('错');
  await page.locator('.recall').click();
  await input.press('Enter');
  await expect(page.locator('.receiver')).not.toHaveAttribute('data-phase', 'tx');
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await expect(page.locator('.display')).not.toHaveAttribute('data-wrong');
  await input.fill('顶针');
  await expect(page.locator('.send')).toBeEnabled();
  await expect(confirmation.locator('.reference')).toHaveCount(0);
  await expect(confirmation.locator('.wave')).toHaveCount(1);
  await namedButton(page, '发送答案').click();
  await expectSolved(page, '正篇', 1);
  await expect(page.locator('.original')).toBeVisible();
  await submit(input, '顶 真');
  await expect(page.locator('.original')).toBeVisible();
  await page.reload();
  await expect(input).toHaveValue('顶 真');
  await expect(confirmation.locator('.reference strong')).toHaveText('顶针 / 顶真');
  await expect(page.locator('.original')).toBeVisible();
  await page.locator('#author-filter').selectOption('卡布奇诺');
  await expect(page.locator('.keys button')).toHaveCount(1);
  await expect(page.locator('.receiver')).toHaveAttribute('data-puzzle-id', '23');
  await expect(namedButton(page, '下一台')).toBeDisabled();
  await expectSolved(page, '正篇', 1);
});

test('touch tuning and long broadcasts fit 320px and 390px, including the board', async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    await page.goto(stationUrl(7));
    await closeRules(page);
    const track = await page.locator('.scale-track').boundingBox();
    await page.touchscreen.tap(track!.x + track!.width * 0.7, track!.y + track!.height / 2);
    await expect(page.locator('.steps')).toHaveText('解码 0/41');
    await expect(page.locator('.band b')).toHaveCount(0);
    await page.goto(stationUrl(1));
    const knob = page.locator('.knob');
    await knob.tap();
    await expect(page.locator('.band b')).toHaveText(['音音音音']);
    await answerInput(page, 1).fill('  ');
    await namedButton(page, '发送答案').tap();
    await expect(page.locator('.screen .verdict')).toHaveText('请输入答案。');
    await expect(page.locator('.band b')).toHaveText(['音音音音']);
    await expect(answerInput(page, 1)).toBeFocused();
    await answerInput(page, 1).fill('音');
    await expect(page.locator('.screen .verdict')).toHaveCount(0);
    await knob.tap();
    await expect(page.locator('.band b').last()).toHaveText('歌歌');
    await page.locator('button.run').tap();
    await expect(page.locator('.band b').last()).toHaveText('歌歌镜镜');
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 730 });
      for (const id of [12, 14, 21, 23, 26, 27, 30]) {
        await page
          .locator('.keys button')
          .nth(puzzles.findIndex((p) => p.id === id))
          .tap();
        await expect(page.locator('.readout')).toBeInViewport();
        await knob.press('Home');
        await expect(page.locator('.ratio')).toHaveCount(byId(id).spectrum.length);
        await knob.press('End');
        await expect(page.locator('.band b')).toHaveCount(byId(id).spectrum.length);
        expect(
          await page.evaluate(() =>
            [
              document.documentElement,
              ...document.querySelectorAll('.display, .transmission, .band b'),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
          ),
        ).toBe(true);
      }
    }
    await namedButton(page, 'DLC第 02 题').tap();
    await answerInput(page, 27).fill('数独');
    await namedButton(page, '发送答案').tap();
    await expect(page.locator('.radio-link, .printing')).toHaveCount(0);
    await expect(page.locator('.screen .reference')).toBeInViewport();
    await expect(page.locator('.screen .reference strong')).toHaveText('数独');
    const boardKey = namedButton(page, '高亮出现 9 次的 9 种字');
    await boardKey.tap();
    await expect(page.locator('.number-grid [data-match]')).toHaveCount(81);
    await boardKey.tap();
    await expect(page.locator('.number-grid [data-match]')).toHaveCount(0);
    const board = page.locator('.number-grid .glyph');
    await expect(board).toHaveCount(81);
    const cells = await board.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect()));
    expect(new Set(cells.map((r) => r.x)).size).toBe(9);
    expect(new Set(cells.map((r) => r.y)).size).toBe(9);
    await expect(board.last()).toBeInViewport();
    expect((await page.locator('.original').innerText()).split('\n')).toEqual(
      byId(27).question.split('\n'),
    );
    await namedButton(page, '返回频谱').tap();
    await expect(page.locator('.band b')).toHaveCount(2);
    await namedButton(page, '重读来信').tap();
    await expect(page.locator('.original')).toBeVisible();
  } finally {
    await page.close();
  }
});

test('about is always open below the channel keys and rules return focus', async ({ page }) => {
  await page.goto(radioUrl);
  const axe = () =>
    new AxeBuilder({ page })
      .exclude('[data-base-ui-focus-guard]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
  expect((await axe()).violations).toEqual([]);
  const rules = namedButton(page, '玩法说明');
  await rules.press('Enter');
  const dialog = page.getByRole('dialog');
  const dial = dialog.getByRole('button', { name: '点旋钮/旋转调频' });
  const words = dialog.locator('.example-map g[data-lit] text:first-child');
  await expect(words).toHaveText(['五', '五', '加', '等', '于', '几']);
  await expect(dialog.locator('.example-answer b')).toHaveText('10');
  await dial.press('Enter');
  await expect(words).toHaveText(['五', '五']);
  await dialog.getByRole('button', { name: '发送' }).click();
  await expect(dialog.getByText('解码成功')).toBeVisible();
  await dial.press('Space');
  await expect(words).toHaveText(['五', '五', '加']);
  await expect(dialog.getByRole('button', { name: '发送' })).toBeEnabled();
  await expect(page.locator('.receiver .step-count b')).toHaveText('0');
  await expect(page.locator('.preset-deck progress').first()).toHaveJSProperty('value', 0);
  await page.setViewportSize({ width: 320, height: 568 });
  expect(
    await page
      .locator('.sheet-body')
      .evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press('Escape');
  await expect(rules).toBeFocused();
  await expect(namedButton(page, '关于本期')).toHaveCount(0);
  const about = page.getByRole('region', { name: '关于本期' });
  await expect(about).toBeVisible();
  await expect(about.getByRole('heading', { name: '制作名单' })).toBeVisible();
  await expect(about).toContainText('群内活动规则');
  await expect(about.locator('ol li')).toHaveCount(3);
  await expect(about).toContainText('FDU pher 的 lzy');
  await expect(about).toContainText('每周五晚 21:00');
  await expect(about).toContainText('18 道正篇和 11 道彩蛋题');
  await expect(about.locator('dd')).toHaveText([
    'PQRST',
    '灵感来源自 FDU pher 的 lzy',
    'Winfrid, proton, ClashのRPC, Gary, 浅眠',
    '浅眠',
    'JCarlson',
  ]);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    const keys = (await page.locator('.channels').boundingBox())!;
    const section = (await about.boundingBox())!;
    expect(section.y).toBeGreaterThanOrEqual(keys.y + keys.height);
    expect(await about.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.locator('.knob').click();
  await submit(answerInput(page, 2), '错');
  await expect(page.locator('.verdict')).toHaveText('解码失败');
  expect((await axe()).violations).toEqual([]);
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
        solved: [1, 19, 20, 23],
        answers: { 1: '镜音连', 19: '西游记', 20: '图片', 23: '海底捞' },
      }),
    );
  }, key);
  await page.goto(stationUrl(20));
  await expect(page.locator('#channel')).toHaveText('正篇 01');
  await expect(answerInput(page, 2)).toHaveValue('');
  await expectSolved(page, '正篇', 2);
  await expect(progress(page, '正篇')).toHaveJSProperty('max', 18);
  await expectSolved(page, 'DLC', 1);
  await expect(progress(page, 'DLC')).toHaveJSProperty('max', 11);
  await namedButton(page, '正篇第 02 题，已解').click();
  await expect(page).toHaveURL(stationUrl(19));
  await expect(answerInput(page, 19)).toHaveValue('西游记');
  await expect(page.locator('.reception')).toHaveCount(0);
  await page.goto(stationUrl(1));
  await expect(page.locator('#channel')).toHaveText('正篇 09');
  await expect(answerInput(page, 1)).toHaveValue('镜音连');
  await namedButton(page, 'DLC第 03 题，已解').click();
  await expect(page.locator('.original')).toContainText('常常会在哪家店里听到？');
  await page.locator('.recall').click();
  await expect(page.locator('.ratio .sr-only')).toHaveText(['2 × 8', '1 × 12']);
});

test('all 29 stations accept their answers and each completion opens once', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl);
  const dialog = page.getByRole('dialog');
  const lastMain = puzzles.filter((puzzle) => !puzzle.dlc).at(-1);
  for (const puzzle of puzzles) {
    const input = page.locator('#answer-' + puzzle.id);
    await expect(page.locator('.difficulty')).toHaveText('难度 ' + puzzle.difficulty);
    await submit(input, [puzzle.answers].flat()[0]);
    await expect(page.locator('.original')).toHaveText(puzzle.question);
    await expect(page.locator('.station-note p')).toHaveText(puzzle.explanation);
    await expect(page.locator('.readout .author')).toHaveText(puzzle.author);
    const reference = page.locator('.reference strong');
    await expect(reference).toHaveText([puzzle.answers].flat().join(' / '));
    if (puzzle.id === 14) {
      await expect(page.locator('.decade')).toHaveCount(10);
      await expect(page.locator('.power-digits')).toHaveText('1' + '0'.repeat(100));
    }
    if (puzzle.id === 27) {
      await expect(page.locator('.number-grid')).toHaveText(
        puzzle.question.split('\n').slice(0, 9).join('\n'),
      );
    }
    await expect(page.locator('.reception')).toContainText('仅凭频谱猜中');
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
    if (puzzle !== puzzles.at(-1)) await namedButton(page, '下一台').click();
  }
  await expect(dialog).toContainText('全部 29 道题');
  await expect(dialog.locator('.completion-kicker')).toHaveText('P&KU 群聊集萃 · 第 6 期');
  await expectCompletionMeters(dialog, 11);
  await expect(dialog.locator('.opening-count b')).toHaveText('0 / 558');
  await expect(dialog.locator('.completion-art')).toHaveAttribute('data-playing', 'true');
  await expect(dialog).not.toContainText('继续挑战');
  await page.keyboard.press('Escape');
  await expect(answerInput(page, 22)).toBeFocused();
  await page.reload();
  await expectSolved(page, '正篇', 18);
  await expectSolved(page, 'DLC', 11);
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
  const scale = page.getByRole('slider', { name: '调谐刻度' });
  await scale.fill('33');
  await scale.fill('5');
  await submit(answerInput(page, 7), '顶针');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.opening-rate strong')).toHaveText('9.7%');
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 558');
  await expect(dialog.locator('.bank-rate')).toHaveText(['12.5%', '5.4%']);
  await expect(dialog.locator('.opening-detail')).toContainText('26 题仅凭频谱猜中');
  const track = dialog.getByRole('slider', { name: '正篇逐题开格率' });
  await track.press('End');
  await expect(dialog.locator('.opening-detail')).toHaveText('正篇 18 · 33 / 41 格 · 80.5%');
  await track.press('Home');
  await expect(track).toHaveAttribute('aria-valuetext', '正篇 01 · 9 / 9 格 · 100%');
  await track.press('ArrowRight');
  await expect(dialog.locator('.opening-detail')).toHaveText('正篇 02 · 0 / 14 格 · 仅凭频谱猜中');
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 558');
  await page.keyboard.press('Escape');
  await page.locator('.knob').press('End');
  await page.reload();
  await namedButton(page, '回看通关').click();
  await expect(dialog.locator('.opening-count b')).toHaveText('54 / 558');
});

test('finishing the main and DLC banks together waits for the full solution and signs off once', async ({
  page,
}) => {
  const solved = puzzles.filter((p) => p.id !== 7).map((p) => p.id);
  await seed(page, { [key]: JSON.stringify({ version: 1, solved }) });
  const input = await openWithClock(page, 7);
  await submit(input, '顶针');
  await checkTransmission(page);
  await page.clock.fastForward(430);
  await expect(page.locator('.letter[data-printing]')).toBeVisible();
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toBeVisible();
  await page.clock.fastForward(850);
  await expect(page.locator('.station-note')).toBeVisible();
  await expect(dialog).not.toBeVisible();
  await page.clock.fastForward(600);
  await expect(dialog).toContainText('全部 29 道题');
  await expect(dialog.locator('.completion-art')).toHaveAttribute('data-playing', 'true');
  await expect(dialog.locator('.opening-rate')).toContainText('缺少 28 题记录');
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
  await namedButton(page, '下一台').click();
  await page.locator('.knob').click();
  await submit(answerInput(page, 24), '魂斗罗');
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
  await submit(answerInput(page, 2), '爷爷');
  await expect(page.locator('.warning')).toContainText('无法保存进度');
  await expectSolved(page, '正篇', 1);
});

test('another tab cannot change a first solve or announce the same milestone twice', async ({
  page,
  context,
}) => {
  await seed(page, {
    ...savedGame(puzzles.filter((p) => !p.dlc && p.id !== 17)),
    [rulesSeen]: '1',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const other = await context.newPage();
  await other.emulateMedia({ reducedMotion: 'reduce' });
  await other.goto(stationUrl(17));
  const otherInput = other.locator('#answer-17');
  await otherInput.fill('另一个草稿');
  const preview = await context.newPage();
  await preview.goto(radioUrl + '?preview=screen#ch-17');
  await page.locator('.tuning-scale input').fill('7');
  await submit(answerInput(page, 17), '回文');
  await expectSolved(other, '正篇', 18);
  await expect(otherInput).toHaveValue('另一个草稿');
  await expect(other.locator('.step-count')).toHaveText('0/22');
  await expectSolved(preview, '正篇', 0);
  await other.locator('.tuning-scale input').fill('18');
  await expect(other.locator('.memory-label')).toHaveText('首次答对 7 格');
  await expect(page.getByRole('dialog').locator('.opening-count b')).toHaveText('7 / 336');
  await expect(other.getByRole('button', { name: '回看通关' })).toBeVisible();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await other.getByRole('button', { name: '回看通关' }).click();
  await expect(other.locator('.opening-count b')).toHaveText('7 / 336');
  await page.reload();
  await expect(page.locator('.reception strong')).toHaveText('提前 15 格猜中');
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
    await expect(page.locator('.reception strong')).toHaveText('提前 ' + remaining + ' 格猜中');
    await page.reload();
    await expect(page.locator('.reception strong')).toHaveText('提前 ' + remaining + ' 格猜中');
  }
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
  await answerInput(page, 17).fill('草稿');
  await expect(page.locator('.warning')).toContainText('未保存');
  await expect(page.locator('footer')).not.toContainText('进度自动保存');
  await page.locator('.tuning-scale input').fill('8');
  await page.locator('.skip button').last().click();
  await page.locator('.skip button').first().click();
  await expect(answerInput(page, 17)).toHaveValue('草稿');
  await expect(page.locator('.step-count')).toHaveText('8/22');
});
