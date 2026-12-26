import { expect, test } from '@playwright/test';
import puzzles from '../../src/sites/fm-radio/puzzles.json' with { type: 'json' };
import {
  skipRules,
  radioUrl,
  closeRules,
  submit,
  bounds,
  expectSolved,
  stationUrl,
  dialReading,
  answerInput,
  namedButton,
  byId,
} from './radio-helpers';

test.beforeEach(skipRules);

test('each click reveals one distinct character, keyboard and channel changes keep independent drafts', async ({
  page,
}) => {
  await page.goto(radioUrl);
  const knob = page.locator('.knob');
  await expect(namedButton(page, '正篇第 01 题')).toHaveAttribute('aria-current', 'true');
  const input = answerInput(page);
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
  await expect(page.locator('.station-note')).toHaveCount(0);
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸']);
  await knob.press('ArrowRight');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈']);
  await page.locator('button.run').click();
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈', '是是']);
  await knob.press('ArrowLeft');
  await expect(page.locator('.steps')).toHaveText('显示 2/9');
  await input.fill('还没想好');
  await namedButton(page, '正篇第 02 题').click();
  await expect(knob).toBeFocused();
  await expect(answerInput(page)).toHaveValue('');
  await expect(page.locator('.ratio')).toHaveCount(2);
  await namedButton(page, '正篇第 01 题').press('Enter');
  await expect(input).toHaveValue('还没想好');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸妈妈妈妈']);
  await knob.press('ArrowLeft');
  await expect(page.locator('.band b')).toHaveText(['爸爸爸爸']);
  await knob.press('End');
  await expect(page.locator('.band b')).toHaveCount(3);
  await expect(page.locator('.original')).toHaveCount(0);
  await knob.click();
  await expect(page.locator('.steps')).toHaveText('显示 9/9');
  await expect(page.locator('.band b')).toHaveCount(3);
  await expect(page.locator('button.run')).toHaveCount(0);
  await knob.press('ArrowLeft');
  await expect(page.locator('.steps')).toHaveText('显示 8/9');
  await knob.press('Home');
  await expect(page.locator('.band b')).toHaveCount(0);
  await expect(page.locator('.ratio')).toHaveCount(3);
});

test('tuning scale and knob stay in sync with a fixed screen', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(stationUrl(5));
  const scale = page.getByRole('slider', { name: '文字显示进度' });
  const knob = page.locator('.knob');
  const screen = page.locator('.screen');
  await expect(scale).toHaveValue('0');
  await expect(namedButton(page, '查看原题')).toBeDisabled();
  const physicalControls = () => bounds(page, '.knob,.response input,.recall,.send');
  const before = await physicalControls();
  await scale.press('ArrowRight');
  await expect(screen.locator('.band b')).toHaveText(['清清']);
  await knob.click();
  await expect(scale).toHaveValue('2');
  await scale.press('End');
  await expect(page.locator('.steps')).toHaveText('显示 11/11');
  await expect(page.locator('.tuning-note')).toHaveText('已显示全部文字');
  await expect(screen.getByRole('button')).toHaveCount(0);
  await submit(answerInput(page), '李清照');
  await expect(scale).toBeDisabled();
  await expect(page.locator('.recall')).toBeEnabled();
  await expect(page.locator('.original')).toHaveText(byId(5).question);
  await expect(page.locator('.reception')).toContainText('已显示全部文字');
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
  await expect(page.getByRole('button', { name: /显示下一种字/ })).toHaveCount(1);
  await expect(page.locator('.lines')).not.toContainText('合体');
  await knob.press('End');
  await expect(page.locator('.steps')).toHaveText('显示 24/24');
  await expect(page.locator('.lines')).toContainText('合体');
  expect(await positions()).toEqual(initial);
  await knob.press('ArrowLeft');
  await expect(page.locator('.memory-label')).toHaveText('最多已查看 24 种字');
  expect(await positions()).toEqual(initial);
  await input.press('Enter');
  await expect(page.locator('.verdict')).toHaveText('请输入答案。');
  expect(await positions()).toEqual(initial);
  await knob.press('Home');
  expect(await track.boundingBox()).toEqual(rail);
  await namedButton(page, '正篇第 11 题').click();
  await expect(page.locator('#channel')).toHaveText('正篇 11');
  await expect(knob).toBeFocused();
  await expect(page.locator('.screen')).toBeInViewport({ ratio: 1 });
});

test('the waveform follows the spectrum and the first solve keeps the furthest reveal', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const track = page.locator('.scale-track');
  await expect(page.locator('.band-labels span')).toHaveText(['2×12', '1×10']);
  await expect(track.locator('.wave path:not(.divider)')).toHaveCount(22);
  await expect(track.locator('.wave > g').first().locator('path:not(.divider)')).toHaveCount(12);
  const box = (await track.boundingBox())!;
  const move = (step: number, deltaY = 0) =>
    page.mouse.move(box.x + (box.width * step) / 22, box.y + box.height / 2 + deltaY);
  const readPeak = () => dialReading(page, 17);
  await page.mouse.click(box.x + (box.width * 19) / 22, box.y + box.height / 2);
  await expect(page.locator('.tuning-note')).toHaveText('左右拖动调整进度，上下滑出取消');
  await expect(page.locator('.steps')).toHaveText('显示 0/22');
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
  await expect(page.locator('.tuning-note')).toHaveText('松开即可取消');
  await expect(track.locator('.target')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('.tuning-note')).toBeEmpty();
  expect(await readPeak()).toBeNull();
  await move(0);
  await page.mouse.down();
  await move(21);
  await move(12);
  await expect(page.locator('.tuning-note')).toContainText('12/22');
  await expect(page.locator('.steps')).toHaveText('显示 0/22');
  expect(await readPeak()).toBeNull();
  await page.mouse.up();
  await expect(page.locator('.steps')).toHaveText('显示 12/22');
  expect(await readPeak()).toBe('12');
  await expect(page.locator('.scale-track [data-lit]')).toHaveCount(12);
  await expect(page.locator('.band [data-latest]')).toHaveText('岛岛');
  await expect(page.locator('.band .ratio .sr-only')).toHaveText(['2 × 12', '1 × 10']);
  await expect(page.locator('.band-labels [data-active]')).toHaveText('2×12');
  await expect(track.locator('.memory-pin')).toHaveCount(0);
  await move(12);
  await page.mouse.down();
  await move(0);
  await expect(page.locator('.tuning-note')).toContainText('将显示 0/22 种字');
  await expect(track.locator('.target')).toHaveCount(1);
  await move(7);
  await page.mouse.up();
  await expect(page.locator('.steps')).toHaveText('显示 7/22');
  await expect(page.locator('.memory-label')).toHaveText('最多已查看 12 种字');
  await expect(page.getByRole('slider', { name: '文字显示进度' })).toHaveAttribute(
    'aria-valuetext',
    '已显示 7 / 22 种字，最多已查看 12 种字',
  );
  await expect(page.locator('.tuning-note')).not.toContainText('提前');
  await expect(track.locator('[data-seen]')).toHaveCount(5);
  await expect(track.locator('[data-lit]')).toHaveCount(7);
  const pin = (await track.locator('.memory-pin').boundingBox())!;
  expect(Math.abs(pin.x - box.x - (box.width * 12) / 22)).toBeLessThan(1);
  await page.locator('.knob').press('Home');
  await expect(page.locator('.band b')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.memory-label')).toHaveText('最多已查看 12 种字');
  const input = answerInput(page);
  await submit(input, '回文');
  const receipt = page.locator('.reception');
  await expect(receipt.locator('strong')).toHaveText('提前 10 格答出');
  await expect(receipt.locator('.sr-only')).toHaveText('首次答对时已查看 12/22');
  await expect(page.locator('.original')).toBeVisible();
  await page.locator('.knob').press('End');
  await expect(page.locator('.memory-label')).toHaveText('首次答对时已查看 12 种字');
  await submit(input, '回文句');
  await page.reload();
  await expect(receipt).toContainText('提前 10 格答出');
  await expectSolved(page, '正篇', 1);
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

test('turning the metal grip still works after pulling inward first', async ({ page }) => {
  await page.goto(stationUrl(7));
  const knob = page.locator('.knob');
  const box = (await knob.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const r = box.width * 0.3;
  await page.mouse.move(x, y - box.width * 0.42);
  await page.mouse.down();
  await page.mouse.move(x, y - r, { steps: 3 });
  await page.mouse.move(x + r, y, { steps: 8 });
  await expect(page.locator('.knob-face')).toHaveAttribute('data-level', '15');
  await expect(page.locator('.step-count')).toHaveText('0/41');
  expect(await dialReading(page, 7)).toBeNull();
  await page.mouse.up();
  await expect(page.locator('.step-count')).toHaveText('15/41');
  expect(await dialReading(page, 7)).toBe('15');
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
    const dial = page.getByRole('button', { name: /^旋钮，已显示/ });
    const knob = (await dial.boundingBox())!;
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
    await touch('touchStart', x + knob.width * 0.3, y);
    await touch('touchMove', x + r, y);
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
    await expect(page.locator('.steps')).toHaveText('显示 0/41');
    await expect(page.locator('.band b')).toHaveCount(0);
    await page.goto(stationUrl(1));
    const knob = page.locator('.knob');
    await knob.tap();
    await expect(page.locator('.band b')).toHaveText(['音音音音']);
    await answerInput(page).fill('  ');
    await namedButton(page, '提交答案').tap();
    await expect(page.locator('.screen .verdict')).toHaveText('请输入答案。');
    await expect(page.locator('.band b')).toHaveText(['音音音音']);
    await expect(answerInput(page)).toBeFocused();
    await answerInput(page).fill('音');
    await expect(page.locator('.screen .verdict')).toHaveCount(0);
    await knob.tap();
    await expect(page.locator('.band b').last()).toHaveText('歌歌');
    await page.locator('button.run').tap();
    await expect(page.locator('.band b').last()).toHaveText('歌歌镜镜');
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 730 });
      for (const id of [12, 14, 24, 23, 26, 27, 30]) {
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
    await answerInput(page).fill('数独');
    await namedButton(page, '提交答案').tap();
    await expect(page.locator('.reply, .printing')).toHaveCount(0);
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
    await namedButton(page, '返回答题').tap();
    await expect(page.locator('.band b')).toHaveCount(2);
    await namedButton(page, '查看原题').tap();
    await expect(page.locator('.original')).toBeVisible();
  } finally {
    await page.close();
  }
});
