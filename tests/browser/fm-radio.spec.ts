import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  skipRules,
  radioUrl,
  submit,
  bounds,
  expectSolved,
  stationUrl,
  answerInput,
  authorFilter,
  namedButton,
  byId,
  openWithClock,
  checkTransmission,
} from './radio-helpers';

test.beforeEach(skipRules);

test('the mobile deck returns to the only author match and to the active key', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(stationUrl(2));
  const deck = page.locator('.preset-deck');
  await expect(page.locator('.masthead h1')).toHaveText('调频广播');
  await expect(page.locator('.masthead .brand strong')).toHaveText('PQR第 6 期');
  const glass = page.locator('#broadcast');
  await expect(glass).toHaveCSS('height', '320px');
  expect((await page.locator('.dial').boundingBox())!.width).toBeGreaterThan(150);
  await deck.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await authorFilter(page).selectOption('浅眠');
  await expect(page.locator('#channel')).toHaveText('正篇 08');
  await expect(glass).toBeInViewport({ ratio: 1 });
  await answerInput(page).fill('草稿');
  await page.locator('.knob').click();
  await deck.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect(glass).not.toBeInViewport();
  await namedButton(page, '正篇第 08 题').click();
  await expect(glass).toBeInViewport({ ratio: 1 });
  await expect(answerInput(page)).toHaveValue('草稿');
  await expect(page.locator('.step-count')).toHaveText('1/22');
});

test('phone controls leave room for the dial and both banks align below the receiver', async ({
  page,
}) => {
  await page.goto(stationUrl(2));
  for (const width of [320, 390, 442, 529, 530, 560, 670, 671, 799]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator('.receiver .hardware')).toHaveCount(2);
    const [input, send, recall] = await bounds(page, '.response input, .receiver .hardware');
    const dial = (await page.locator('.dial').boundingBox())!;
    expect(input.right).toBeLessThan(send.x);
    expect(input.y).toBeCloseTo(send.y, 0);
    expect(input.height).toBeCloseTo(send.height, 0);
    expect(send.y).toBeCloseTo(recall.y, 0);
    expect(send.right).toBeLessThan(recall.x);
    expect(send.width).toBeCloseTo(recall.width, 0);
    expect(send.height).toBeGreaterThanOrEqual(44);
    expect(recall.height).toBeCloseTo(send.height, 0);
    if (width >= 390) expect(dial.width).toBeGreaterThan(180);
    expect(dial.y).toBeGreaterThan(input.bottom);
    expect(dial.x + dial.width / 2).toBeCloseTo((input.left + recall.right) / 2, 0);
  }
  for (const width of [320, 390, 442, 500, 560, 670, 671, 685, 799]) {
    await page.setViewportSize({ width, height: 800 });
    const [main, dlc] = await Promise.all(
      [0, 1].map((i) => bounds(page.locator('.keys').nth(i), 'button')),
    );
    const columns = 9;
    expect(main.slice(0, columns).every((key) => key.y === main[0].y)).toBe(true);
    expect(main[columns].y).toBeGreaterThan(main[0].bottom);
    expect(main.slice(columns, columns * 2).map((key) => key.x)).toEqual(
      main.slice(0, columns).map((key) => key.x),
    );
    expect(dlc.map((key) => key.x)).toEqual(main.slice(0, 7).map((key) => key.x));
  }
});

test('the filter keys keep their appearance and position through resize, replay and author changes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?preview=screen#ch-2');
  const toggle = namedButton(page, '只看未解');
  const tools = page.locator('.channel-tools');
  const appearance = () =>
    tools.locator(':scope > *').evaluateAll((keys) =>
      keys.map((key) => {
        const { height, fontSize, fontWeight, backgroundColor, borderColor, boxShadow, color } =
          getComputedStyle(key);
        return { height, fontSize, fontWeight, backgroundColor, borderColor, boxShadow, color };
      }),
    );
  const positions = async () =>
    (await bounds(tools, ':scope > *')).map(({ x, width }) => [x, width]);

  await page.setViewportSize({ width: 799, height: 800 });
  const off = await appearance();
  await toggle.press('Space');
  const on = await appearance();
  expect(on[0].boxShadow).not.toBe(off[0].boxShadow);
  expect(on[1]).toEqual(off[1]);
  for (const width of [800, 1366, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await appearance()).toEqual(on);
  }
  await toggle.press('Space');
  expect(await appearance()).toEqual(off);
  const initial = await positions();
  await page.goto(radioUrl + '?preview=presets&stage=main#ch-24');
  await expect(namedButton(page, '回看通关')).toBeVisible();
  expect(await positions()).toEqual(initial);
  expect(await appearance()).toEqual(off);
  const author = authorFilter(page);
  for (const name of ['记忆°Blank丶', '琳奈', '']) {
    await author.selectOption(name);
    expect(await positions()).toEqual(initial);
    expect(
      await page.locator('.filter span').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});

test('unsolved scanning follows the original station order within the author filter', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(2));
  const first = answerInput(page);
  await submit(first, '爷爷');
  await expect(page.locator('.lookup-tip')).toHaveText('点波形查字');
  const filter = namedButton(page, '只看未解');
  await filter.click();
  await expect(page.locator('#channel')).toHaveText('正篇 02');
  await expect(page.locator('.key-slot')).toHaveCount(1);
  await namedButton(page, 'DLC第 07 题').click();
  await expect(page.locator('#channel')).toHaveText('DLC 07');
  await namedButton(page, '正篇第 02 题').click();
  await expect(page.locator('#channel')).toHaveText('正篇 02');
  await authorFilter(page).selectOption('Xqbk');
  await expect(page.locator('.keys button')).toHaveText(['05', '07']);
  await expect(page.locator('#channel')).toHaveText('DLC 05');
  await submit(answerInput(page), [byId(26).answers].flat()[0]);
  await expect(page.locator('.original')).toBeVisible();
  await namedButton(page, 'DLC第 07 题').click();
  await expect(page.locator('#channel')).toHaveText('DLC 07');
  await expect(page.locator('.keys button')).toHaveCount(1);
  await authorFilter(page).selectOption('Gary');
  await expect(filter).toBeDisabled();
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
  await expect(first).toHaveValue('爷爷');
});

test('the first lookup tip gets six seconds outside dialogs and only appears once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const input = await openWithClock(page, 2);
  const tip = page.getByText('点波形查字', { exact: true });
  const dialog = page.getByRole('dialog');
  await submit(input, '爷爷');
  await namedButton(page, '玩法说明').press('Enter');
  await expect(dialog).toBeVisible();
  await checkTransmission(page);
  await page.clock.fastForward(430);
  await expect(page.locator('.original')).toHaveText(byId(2).question);
  await expect(tip).toHaveCount(0);
  await page.clock.fastForward(8000);
  await page.keyboard.press('Escape');
  await expect(tip).toBeVisible();

  await page.clock.fastForward(2000);
  const title = namedButton(page, '调频广播');
  for (let i = 0; i < 3; i++) await title.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(tip).toHaveCount(0);
  await page.clock.fastForward(8000);
  await page.keyboard.press('Escape');
  await expect(tip).toBeVisible();
  await page.clock.fastForward(3999);
  await expect(tip).toBeVisible();
  await page.clock.fastForward(1);
  await expect(tip).toHaveCount(0);

  await namedButton(page, '正篇第 02 题').press('Enter');
  await submit(input, '西游记');
  await checkTransmission(page);
  await page.clock.fastForward(430);
  await expect(page.locator('.original')).toHaveText(byId(19).question);
  await expect(tip).toHaveCount(0);
});

test('the lookup tip keeps its remaining time across the spectrum, dial and station changes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const input = await openWithClock(page, 2);
  const tip = page.getByText('点波形查字', { exact: true });
  await submit(input, '爷爷');
  await expect(tip).toBeVisible();

  await page.clock.fastForward(1000);
  await namedButton(page, '返回频谱').press('Enter');
  await expect(tip).toHaveCount(0);
  await page.clock.fastForward(7200);
  await namedButton(page, '原题面').press('Enter');
  await expect(tip).toBeVisible();

  await page.clock.fastForward(1000);
  const box = (await page.locator('.knob').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y);
  await expect(tip).toHaveCount(0);
  await page.clock.fastForward(8000);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(tip).toBeVisible();

  await page.clock.fastForward(1000);
  await namedButton(page, '正篇第 02 题').press('Enter');
  await expect(tip).toHaveCount(0);
  await page.clock.fastForward(8000);
  await namedButton(page, '正篇第 01 题，已解').press('Enter');
  await expect(tip).toBeVisible();
  await page.clock.fastForward(2999);
  await expect(tip).toBeVisible();
  await page.clock.fastForward(1);
  await expect(tip).toHaveCount(0);
});

test('the hidden station decodes its call sign without touching progress or the current draft', async ({
  page,
}) => {
  await page.goto(stationUrl(13));
  await page.locator('.knob').click();
  const input = answerInput(page);
  await input.fill('未发送');
  const read = () => page.evaluate(() => Object.entries(localStorage));
  const before = await read();
  const title = page.getByRole('button', { name: '调频广播', exact: true });
  for (let i = 0; i < 3; i++) await title.press('Enter');
  const dial = page.getByRole('dialog', { name: '零号电台' });
  await expect(dial).toBeVisible();
  const program = dial.locator('.night-program');
  await expect(program).toHaveText('');
  for (let i = 1; i <= 3; i++)
    await dial.getByRole('button', { name: '解码第 ' + i + ' 组信号' }).press('Space');
  await expect(dial.locator('.night-keys button')).toHaveText(['P', 'Q', 'R']);
  await expect(dial.getByRole('button', { disabled: true })).toHaveCount(3);
  await expect(program).toHaveText('PQR');
  await expect(program.locator('.night-stars').first()).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(title).toBeFocused();
  await expect(input).toHaveValue('未发送');
  await expect(page.locator('.step-count')).toHaveText('1/21');
  expect(await read()).toEqual(before);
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
  expect(html).toContain('18 道正篇和 7 道 DLC');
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

test('accepts alternate answers and only shows a note when the puzzle has one', async ({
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
  await expect(page.locator('.original')).toHaveText(byId(3).question);
  await expect(page.locator('.station-note')).toHaveCount(0);
  await page.locator('.recall').click();
  await expect(page.locator('.original')).toHaveCount(0);
  await page.locator('.recall').click();
  await expect(page.locator('.original')).toHaveText(byId(3).question);
  await expect(page.locator('.station-note')).toHaveCount(0);
  await page.goto(stationUrl(11));
  await expect(page.getByRole('heading', { name: '正篇 14' })).toBeVisible();
  await expect(page.locator('.station-note')).toHaveCount(0);
  await submit(input, '山西和山东');
  await expect(page.locator('.reference strong')).toHaveText('山东和山西');
  await page.reload();
  await expect(input).toHaveValue('山西和山东');
  await expect(page.locator('.station-note')).toContainText('河北');
  await expectSolved(page, '正篇', 2);
});

test('resizing across the side deck breakpoint preserves the draft, tuning and highlights', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(17));
  const radio = page.locator('.radio');
  const bank = page.getByRole('region', { name: '选台' });
  await expect(page.locator('.masthead .brand h1')).toHaveText('调频广播');
  await expect(radio.locator('header, h1')).toHaveCount(0);
  const entry = answerInput(page);
  const box = (await radio.boundingBox())!;
  expect((await bank.boundingBox())!.x).toBeGreaterThanOrEqual(box.x + box.width - 1);
  await page.locator('.knob').click();
  await entry.fill('回文');
  await page.setViewportSize({ width: 799, height: 820 });
  await expect(page).toHaveURL(stationUrl(17));
  const stacked = (await radio.boundingBox())!;
  expect((await bank.boundingBox())!.y).toBeGreaterThanOrEqual(stacked.y + stacked.height - 10);
  await expect(entry).toHaveValue('回文');
  await expect(page.locator('.steps')).toHaveText('解码 1/22');
  await expect(page.locator('.band-pick')).toHaveCount(0);
  await entry.press('Enter');
  await expect(page.locator('.original')).toBeVisible();
  await expect(page.locator('.reception strong')).toHaveText('提前 21 格猜中');
  await page.setViewportSize({ width: 1366, height: 820 });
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
  await authorFilter(page).selectOption('浅眠');
  expect(await key.boundingBox()).toEqual(keyBefore);
  await expect(page.locator('.keys button')).toHaveCount(1);
  await expect(page.locator('.key-slot')).toHaveCount(24);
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
  const input = answerInput(page);
  await submit(input, '回文');
  await expect(page.locator('.reference strong')).toHaveText('回文句 / 回文');
  await expect(page.locator('.original')).toHaveText(byId(17).question);
  await expect(page.locator('.station-note')).toHaveCount(0);
  await expect(page.locator('.reference > svg')).toBeVisible();
  await expect(page.locator('.frequency-lookup')).toBeVisible();
  expect(await glass.boundingBox()).toEqual(panel);
  expect(await page.locator('.knob').boundingBox()).toEqual(dial);
  const pivots = page.locator('.glyph[data-pivot]');
  await expect(pivots).toHaveText(['水', '松', '木']);
  const positions = await pivots.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().left),
  );
  expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(1);
  const original = page.locator('.original');
  const answer = (await page.locator('.reference strong').boundingBox())!;
  expect(answer.y + answer.height).toBeLessThan((await original.boundingBox())!.y);
  for (const width of [800, 899, 1023, 1024, 1366]) {
    await page.setViewportSize({ width, height: 781 });
    const [field, send, recall] = await bounds(page, '.response input, .send, .recall');
    expect(field.y).toBeCloseTo(send.y, 0);
    expect(send.y).toBeCloseTo(recall.y, 0);
    expect(field.right).toBeLessThanOrEqual(send.x);
    expect(send.right).toBeLessThan(recall.x);
    const radio = (await page.locator('.radio').boundingBox())!;
    const deck = (await page.locator('.preset-deck').boundingBox())!;
    expect(deck.x).toBeGreaterThanOrEqual(radio.x + radio.width - 1);
    const title = (await page.locator('.masthead h1').boundingBox())!;
    const issue = (await page.locator('.masthead .brand strong').boundingBox())!;
    expect(issue.x).toBeGreaterThan(title.x + title.width);
    expect(issue.y + issue.height / 2).toBeCloseTo(title.y + title.height / 2, 0);
    const nav = (await page.locator('.masthead nav').boundingBox())!;
    expect(issue.x + issue.width).toBeLessThan(nav.x);
    expect(title.height).toBeLessThanOrEqual(nav.height);
    const dlcKeys = await bounds(page, '.preset-row:last-child .keys button');
    expect(new Set(dlcKeys.map((key) => key.y)).size).toBe(2);
    const screen = (await glass.boundingBox())!;
    const tuner = (await page.locator('.tuning').boundingBox())!;
    expect(tuner.x).toBeCloseTo(screen.x + screen.width, 0);
    expect(tuner.y).toBeCloseTo(screen.y, 0);
    const keys = await bounds(page, '.keys button');
    expect(keys.every((key) => key.height <= 38)).toBe(true);
    const widths = keys.map((key) => key.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    const columns = keys.slice(0, 4).map((key) => key.x);
    expect(keys.slice(0, 18).map((key) => key.x)).toEqual(
      Array.from({ length: 18 }, (_, i) => columns[i % 4]),
    );
    expect(dlcKeys.map((key) => key.x)).toEqual([...columns, ...columns.slice(0, 3)]);
    const gapX = keys[1].x - keys[0].right;
    const gapY = keys[4].y - keys[0].bottom;
    expect(gapX).toBeCloseTo(gapY, 0);
    const filters = await bounds(page, '.channel-tools > *');
    expect(filters.map((key) => key.x)).toEqual([columns[0], columns[2]]);
    expect(filters.map((key) => key.height)).toEqual([40, 40]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await expect(page.locator('.transmission')).not.toHaveAttribute('data-more', /.+/);
  }
  await page.setViewportSize({ width: 899, height: 781 });
  const letter = (await page.locator('.letter').boundingBox())!;
  const question = (await original.boundingBox())!;
  expect(question.x + question.width).toBeCloseTo(letter.x + letter.width, 0);
  await expect(input).toHaveValue('回文');
});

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
  await answerInput(page).fill('季姬击鸡记');
  await page.locator('.send').click();
  await expect(program.locator('.station-note')).toHaveCount(0);
  // The shorter reply fits the larger phone. Use a narrow screen to exercise scrolling.
  await page.setViewportSize({ width: 320, height: 844 });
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
  await expect(program.locator('.original .glyph').last()).toBeInViewport();
  expect(await fixed()).toEqual(beforeScroll);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageY);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => program.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await program.press('Home');
  await expect(display).toHaveAttribute('data-more', 'below');
  await page.setViewportSize({ width: 390, height: 844 });
  await namedButton(page, '返回频谱').click();
  await expect(page.getByRole('slider', { name: '调谐刻度' })).toHaveValue('1');
  expect(await knob.boundingBox()).toEqual(before);
});

test('sending keeps the tuned grid visible until the station opens the solution automatically', async ({
  page,
}) => {
  const input = await openWithClock(page, 1);
  const receiver = page.locator('.receiver');
  const title = namedButton(page, '调频广播');
  await page.locator('.knob').click();
  await page.locator('.knob').click();
  const controls = () => bounds(page, '.screen,.knob,.send,.recall,.response input');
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
    await expect(page.locator('.original, .reference')).toHaveCount(0);
  };
  await input.press('Enter');
  await expect(receiver).toHaveAttribute('data-phase', 'tx');
  expect(await controls()).toEqual(idle);
  expect(await page.locator('.scale-track').boundingBox()).toEqual(rail);
  await expect(title).toBeDisabled();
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
  await expect(page.locator('.dial-rule i')).toHaveCSS('animation-direction', 'reverse');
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
  await expect(title).toBeEnabled();
  await expect(page.locator('.lookup-tip')).toBeVisible();
  await expect(page.locator('.original.printing')).toHaveText(byId(1).question);
  const post = await page.locator('.letter').boundingBox();
  const answerBox = await page.locator('.reference strong').boundingBox();
  await expect(page.locator('.station-note')).toHaveCount(0);
  await page.clock.fastForward(900);
  await expect(page.locator('.original')).not.toHaveClass(/printing/);
  await expect(page.locator('.station-note')).toHaveCount(0);
  expect(await page.locator('.reference strong').boundingBox()).toEqual(answerBox);
  expect(await page.locator('.letter').boundingBox()).toEqual(post);
  expect(await controls()).toEqual(idle);
  await expect(page.locator('.letter-station')).toHaveText('答案');
  await expect(page.locator('.send')).toBeDisabled();
  await expect(page.locator('.original')).toHaveText(byId(1).question);
  await expectSolved(page, '正篇', 1);
  await namedButton(page, '返回频谱').press('Enter');
  await expect(page.locator('.band b')).toHaveText(['音音音音', '歌歌']);
  await expect(page.locator('.original, .reference')).toHaveCount(0);
  await namedButton(page, '原题面').press('Space');
  await expect(page.locator('.original')).toHaveText(byId(1).question);
  await expect(page.locator('.reply')).toHaveCount(0);
});

test('changing channels during a broadcast never delivers an answer to another channel', async ({
  page,
}) => {
  const input = await openWithClock(page, 1);
  await submit(input, '镜音连');
  await expect(page.locator('.reply')).toHaveText('电台核对中');
  await expect(page.locator('.original, .reference')).toHaveCount(0);
  await namedButton(page, '正篇第 10 题').click();
  await page.clock.fastForward(3000);
  await expect(answerInput(page)).toHaveValue('');
  await expect(page.locator('.reply, .reference, .original')).toHaveCount(0);
  await expectSolved(page, '正篇', 1);
  await namedButton(page, '正篇第 09 题').click();
  await expect(page.locator('.original')).toHaveText(byId(1).question);
});

test('answer early, retry, switch original, accept aliases and restore the successful text', async ({
  page,
}) => {
  await page.goto(stationUrl(7));
  const input = answerInput(page);
  const confirmation = page.locator('.screen #confirmation');
  await expect(confirmation.locator('.reference')).toHaveCount(0);
  const radio = page.locator('.radio');
  const height = await radio.evaluate((node) => node.getBoundingClientRect().height);
  await input.press('Enter');
  await expect(confirmation.locator('.verdict')).toHaveText('请输入答案。');
  await expect(page.getByText('请输入答案。', { exact: true })).toHaveCount(1);
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-describedby', 'confirmation');
  await expect(confirmation.locator('.reply')).toHaveCount(1);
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
  await namedButton(page, '原题面').click();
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
  await authorFilter(page).selectOption('卡布奇诺');
  await expect(page.locator('.keys button')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'DLC 03' })).toBeVisible();
  await expect(namedButton(page, 'DLC第 03 题')).toHaveAttribute('aria-current', 'true');
  await expectSolved(page, '正篇', 1);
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
  const dial = dialog.getByRole('button', { name: '按住旋钮转一转！' });
  const words = dialog.locator('.example-map g[data-lit] text:first-child');
  await expect(words).toHaveText(['五', '五']);
  await dial.press('End');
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
  const about = page.getByRole('region', { name: '关于本期' });
  await expect(about).toBeVisible();
  await expect(about.getByRole('heading', { name: '制作名单' })).toBeVisible();
  await expect(about).not.toContainText('群内活动规则');
  await expect(about.locator('ol')).toHaveCount(0);
  await expect(about).toContainText('FDU pher 的 lzy');
  await expect(about).toContainText('每周五晚 21:00');
  await expect(about).toContainText('18 道正篇和 7 道彩蛋题');
  await expect(about.locator('dd')).toHaveText([
    'PQRST',
    '灵感来源自 FDU pher 的 lzy',
    'Winfrid, proton, ClashのRPC, Gary, 浅眠',
    '浅眠',
    'JCarlson',
  ]);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    const keys = (await page.getByRole('region', { name: '选台' }).boundingBox())!;
    const section = (await about.boundingBox())!;
    expect(section.y).toBeGreaterThanOrEqual(keys.y + keys.height);
    expect(await about.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.locator('.knob').click();
  await submit(answerInput(page), '错');
  await expect(page.locator('.verdict')).toHaveText('解码失败');
  expect((await axe()).violations).toEqual([]);
});
