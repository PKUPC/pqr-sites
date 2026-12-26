import { expect, test } from '@playwright/test';
import {
  radioUrl,
  closeRules,
  submit,
  bounds,
  stored,
  radioEntries,
  stationUrl,
  answerInput,
  namedButton,
} from './radio-helpers';

test('short landscape dialogs keep their content and close controls accessible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: '关闭', exact: true });
  await page.goto(stationUrl(2));
  const knob = dialog.getByRole('button', { name: '按住旋钮转一转！' });
  const scale = dialog.locator('.example-control .scale');
  await expect(dialog.locator('.instructions')).toBeInViewport({ ratio: 1 });
  await expect(knob).toBeInViewport({ ratio: 1 });
  await expect(scale).toBeInViewport({ ratio: 1 });
  await expect(scale.locator('text')).toHaveText(['0', '1', '2', '3', '4', '5']);
  await expect(scale.locator('.live text')).toHaveText('1');
  await knob.click();
  await expect(scale.locator('.live text')).toHaveText('2');
  await expect(dialog.locator('.example-hint')).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await page.locator('.call-sign').click({ clickCount: 3 });
  await expect(dialog.locator('.night-keys')).toBeInViewport({ ratio: 1 });
  await close.click();
  await expect(page.locator('.call-sign')).toBeFocused();
  await page.goto(radioUrl + '?preview=completion');
  await expect(dialog.locator('.completion-close')).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
});

test('opening rules show once, preserve the station and support turning the sample dial', async ({
  page,
}) => {
  const seen = 'pqr:fm-radio:rules-seen:v1';
  const dialog = page.getByRole('dialog', { name: '玩法说明' });
  await page.goto(radioUrl + '?preview=completion&stage=main');
  await expect(page.getByRole('dialog')).toContainText('全部正篇');
  expect(await stored(page, seen)).toBeNull();
  await page.goto(stationUrl(27));
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.instructions p')).toHaveText([
    '将一道 Quiz 中的所有标点删除，剩余的文字按照出现次数从高到低慢慢放出。左侧给出的是汉字出现的频数与次数。',
    '每点击一次旋钮，都会有更多信息。尽可能早地回答出原 Quiz 的答案吧！',
  ]);
  const knob = dialog.getByRole('button', { name: '按住旋钮转一转！' });
  const face = dialog.locator('.knob-face');
  const letters = dialog.locator('.example-map text[y="60"]');
  await expect(face).toHaveAttribute('data-level', '01');
  await expect(letters).toHaveText(['五', '五']);
  await expect(dialog.locator('.example-blank')).toHaveCount(4);
  await expect(dialog.locator('.example-hint')).toHaveText('出现次数多的字先亮，随时可以发答案！');
  await dialog.getByRole('button', { name: '发送' }).click();
  await expect(dialog.locator('.example-send')).toHaveText('解码成功');
  await knob.click();
  await expect(letters).toHaveText(['五', '五', '加']);
  await expect(dialog.locator('.example-send')).toHaveText('发送');
  await knob.press('Home');
  await expect(letters).toHaveCount(0);
  await expect(dialog.locator('.example-blank')).toHaveCount(6);
  const box = (await knob.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    r = box.width * 0.4;
  await page.mouse.move(x, y - r);
  await page.mouse.down();
  await page.mouse.move(x + r, y, { steps: 8 });
  await page.mouse.up();
  await expect(face).toHaveAttribute('data-level', '02');
  await expect(letters).toHaveText(['五', '五', '加']);
  await expect(page.locator('.receiver .step-count b')).toHaveText('0');
  await page.reload();
  await expect(page.locator('.receiver')).toHaveAttribute('data-puzzle-id', '27');
  await expect(dialog).toHaveCount(0);
  const rules = namedButton(page, '玩法说明');
  await rules.click();
  await expect(face).toHaveAttribute('data-level', '01');
  await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(rules).toBeFocused();
  await page.reload();
  await expect(page.locator('.receiver')).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test('closing the secret station never mounts the rules during the exit transition', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(radioUrl + '?preview=screen');
  const title = page.getByRole('button', { name: '调频广播', exact: true });
  const secret = page.getByRole('dialog', { name: '零号电台' });
  // A final visibility assertion misses a flash while the portal is still mounted.
  const flashes = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    const observer = new MutationObserver(() => {
      document.querySelectorAll('[role="dialog"] h2').forEach((node) => seen.add(node.textContent));
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return seen;
  });
  for (const action of ['关闭', 'Escape']) {
    await title.click({ clickCount: 3 });
    await expect(secret).toBeVisible();
    await expect(secret).toHaveText('', { useInnerText: true });
    await expect(secret.getByRole('button')).toHaveCount(4);
    if (action === 'Escape') await page.keyboard.press('Escape');
    else await secret.getByRole('button', { name: action, exact: true }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(title).toBeFocused();
  }
  expect(await flashes.evaluate((seen) => [...seen])).toEqual(['零号电台']);
});

test('frequency labels stay centred over the same bands through tuning and lookup', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?preview=screen&stage=open#ch-13');
  const scale = page.locator('.tuning-scale');
  const labels = scale.locator('.band-labels span');
  const active = scale.locator('.band-labels [data-active]');
  await expect(labels).toHaveText(['3×2', '2×5', '1×14']);
  await expect(active).toHaveText('3×2');
  const separators = scale.locator('.wave .divider');
  await expect(separators).toHaveCount(2);
  await expect(separators.first()).toHaveCSS('stroke-width', '1.5px');
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const wave = (await scale.locator('.wave').boundingBox())!;
    const centers = [1, 4.5, 14];
    for (let i = 0; i < centers.length; i++) {
      await expect(labels.nth(i)).toBeVisible();
      const b = (await labels.nth(i).boundingBox())!;
      expect(Math.abs(b.x + b.width / 2 - (wave.x + (wave.width * centers[i]) / 21))).toBeLessThan(
        1,
      );
      expect(b.y + b.height).toBeLessThan(wave.y);
    }
  }
  await scale.locator('input').fill('3');
  await expect(active).toHaveText('2×5');
  await page.goto(radioUrl + '?preview=screen&stage=letter#ch-13');
  await expect(page.locator('.original')).toBeVisible();
  const first = (await labels.first().boundingBox())!;
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
  await expect(active).toHaveText('3×2');
  await expect(page.locator('.original [data-match]')).toHaveCount(6);
});

test('short bands keep the current label readable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 730 });
  await page.goto(stationUrl(26));
  await closeRules(page);
  const scale = page.locator('.tuning-scale');
  for (const [step, expected] of [
    [1, '13×1'],
    [2, '8×1'],
    [3, '7×1'],
    [4, '4×3'],
    [7, '3×2'],
    [9, '2×7'],
    [16, '1×24'],
  ] as const) {
    await scale.locator('input').fill(String(step));
    await expect(scale.locator('.band-labels [data-active]:visible')).toHaveText(expected);
    const disjoint = await scale
      .locator('.band-labels span:visible')
      .evaluateAll((els) =>
        els.every(
          (el, i) =>
            i === 0 || els[i - 1].getBoundingClientRect().right < el.getBoundingClientRect().left,
        ),
      );
    expect(disjoint).toBe(true);
  }
});

test('the full-width waveform turns into clickable frequency bands on reply', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(19));
  await closeRules(page);
  const screen = page.locator('#broadcast');
  const top = await screen.locator('.readout').boundingBox();
  const track = await screen.locator('.scale-track').boundingBox();
  expect(top!.y + top!.height).toBeLessThan((await screen.locator('.lines').boundingBox())!.y);
  expect(track!.width).toBeGreaterThan((await screen.boundingBox())!.width * 0.8);
  const traces = (selector: string) =>
    screen.locator(selector).evaluateAll((paths) => paths.map((path) => path.getAttribute('d')));
  const tuning = await traces('.scale-track path:not(.divider)');
  const fixed = () =>
    bounds(screen, '.readout, .author, .meter-level, .steps, .scale-track, .wave, .needle');
  await page.locator('.knob').click();
  const before = await fixed();
  const labels = screen.locator('.graduations b:visible');
  const ticks = await labels.allTextContents();
  expect(ticks.length).toBeGreaterThan(1);
  await answerInput(page, 19).fill('西游记');
  await page.locator('.send').click();
  await expect(page.locator('.original')).toBeVisible();
  const keys = screen.locator('.band-pick');
  await expect(keys).toHaveCount(2);
  await expect(labels).toHaveText(ticks);
  await expect(keys).toHaveText(['', '']);
  expect(await traces('.scale-track path:not(.divider)')).toEqual(tuning);
  expect(await fixed()).toEqual(before);
  await page.mouse.click(track!.x + track!.width / 14, track!.y + 10);
  await expect(screen.locator('.glyph[data-match]')).toHaveCount(8);
  await keys.first().press('Enter');
  await expect(screen.locator('.glyph[data-match]')).toHaveCount(0);
  await namedButton(page, '返回频谱').click();
  expect(await screen.locator('.scale-track').boundingBox()).toEqual(track);
});

test('preview links use the normal dial and reply controls without saving progress', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?preview=screen#ch-17');
  const screen = page.locator('#broadcast');
  const input = answerInput(page, 17);
  await input.fill('我的猜想');
  await expect(page).toHaveURL(radioUrl + '?preview=screen&stage=open#ch-17');
  const before = await screen.boundingBox();
  const wave = () =>
    screen.locator('.scale-track .wave').evaluate((svg) => ({
      trace: Array.from(svg.querySelectorAll('path'), (path) => path.getAttribute('d')),
      mask: getComputedStyle(svg).maskImage,
    }));
  const waveform = await wave();
  await expect(screen.locator('.runs')).toHaveText(['', '']);
  const positions = () => bounds(screen, '.run, .scale-track');
  const grid = await positions();
  const marker = (index: number) =>
    screen
      .locator('.run')
      .nth(index)
      .evaluate((el) => {
        const line = getComputedStyle(el, '::after');
        return {
          height: line.height,
          color: line.backgroundColor,
          shadow: line.boxShadow,
          dots: getComputedStyle(el, '::before').backgroundImage,
        };
      });
  const next = await marker(0);
  const unread = await marker(2);
  expect(unread).toMatchObject({ height: '2px', shadow: 'none', dots: 'none' });
  expect(next.color).not.toEqual(unread.color);
  await screen.getByRole('button', { name: /点亮下一组/ }).press('Enter');
  await expect(screen.locator('.step-count')).toHaveText('1/22');
  await expect(screen.locator('button.run')).toBeFocused();
  expect(await marker(1)).toMatchObject({ height: '4px', shadow: 'none', dots: 'none' });
  expect(await marker(2)).toEqual(unread);
  expect(await wave()).toEqual(waveform);
  expect(await positions()).toEqual(grid);
  await page.locator('.knob').press('Home');
  expect(await marker(0)).toEqual(next);
  expect(await marker(2)).toEqual(unread);
  expect(await positions()).toEqual(grid);
  await page.locator('.knob').click();
  await expect(input).toHaveValue('我的猜想');
  await expect(screen.locator('.step-count')).toHaveText('1/22');
  await expect(screen.locator('.band b')).toHaveText(['自自']);
  expect(await screen.boundingBox()).toEqual(before);
  await page.goto(radioUrl + '?preview=screen&stage=decode#ch-17');
  await expect(screen.locator('.step-count')).toHaveText('12/22');
  await page.locator('.knob').press('ArrowLeft');
  await expect(screen.locator('.step-count')).toHaveText('11/22');
  await submit(input, '回文');
  await expect(screen.locator('.original')).toBeVisible();
  await expect(screen.locator('.byline .author')).toHaveText('浅眠');
  await expect(screen.locator('.step-count')).toHaveText('11/22');
  await screen.locator('.band-pick').last().click();
  await expect(screen.locator('.glyph[data-match]')).toHaveCount(10);
  expect(await screen.boundingBox()).toEqual(before);
  await page.locator('.recall').click();
  await expect(screen.locator('.step-count')).toHaveText('11/22');
  await page.goto(radioUrl + '?preview=screen&stage=open#ch-17');
  await expect(screen.locator('.step-count')).toHaveText('0/22');
  await page.locator('.knob').click();
  await submit(input, '回文');
  await expect(page.locator('.reception strong')).toHaveText('提前 21 格猜中');
  expect(await radioEntries(page)).toEqual([]);
});

test('the opening grid reveals one group at a time and the letter stays readable on a phone', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(stationUrl(2));
  await closeRules(page);
  const next = page.getByRole('button', { name: /点亮下一组/ });
  await expect(next).toHaveCount(1);
  await expect(page.locator('.runs')).toHaveText(['', '', '']);
  await next.click();
  await expect(page.locator('.runs')).toHaveText(['爸爸爸爸', '', '']);
  await expect(next).toHaveAttribute('aria-label', '点亮下一组，出现 4 次');
  await next.click();
  await expect(page.locator('.runs')).toHaveText(['爸爸爸爸妈妈妈妈', '', '']);
  await expect(next).toHaveAttribute('aria-label', '点亮下一组，出现 2 次');
  await page.locator('.knob').press('ArrowLeft');
  await page.locator('.knob').press('ArrowLeft');
  await expect(page.locator('.runs')).toHaveText(['', '', '']);
  await answerInput(page, 2).fill('爷爷');
  await page.locator('.send').click();
  await expect(page.locator('.reference strong')).toHaveText('爷爷');
  await expect(page.locator('.reception')).toContainText('提前 7 格猜中');
  await page.getByRole('button', { name: /高亮出现 4 次/ }).click();
  await expect(page.locator('.original [data-match]')).toHaveCount(8);
  await expect(page.locator('.band-pick').first()).toBeInViewport({ ratio: 1 });
  await page.reload();
  await expect(page.locator('.original')).toBeVisible();
  await expect(page.locator('.reception')).toContainText('提前 7 格猜中');
});

test('old bottom links open the same station in the responsive layout and preserve tuning', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 800 });
  const url = stationUrl(17);
  await page.goto(radioUrl + '?layout=bottom#ch-17');
  await closeRules(page);
  await expect(page).toHaveURL(url);
  const radio = (await page.locator('.radio').boundingBox())!;
  const deck = (await page.locator('.preset-deck').boundingBox())!;
  expect(deck.x).toBeGreaterThanOrEqual(radio.x + radio.width - 1);
  await expect(page.locator('#channel')).toHaveText('正篇 08');
  const knob = page.locator('.knob');
  const input = answerInput(page, 17);
  const before = await knob.boundingBox();
  await knob.click();
  await knob.press('ArrowRight');
  await input.fill('回文');
  await expect(page.locator('.knob-face')).toHaveAttribute('data-level', '02');
  await expect(input).toHaveValue('回文');
  await expect(page.locator('.step-count')).toHaveText('2/22');
  expect(await knob.boundingBox()).toEqual(before);
  await input.press('Enter');
  await page.locator('.band-pick').last().click();
  await expect(page.locator('.glyph[data-match]')).toHaveCount(10);
  await expect(page.locator('.reception')).toContainText('提前 20 格猜中');
  await namedButton(page, '返回频谱').click();
  await expect(page).toHaveURL(url);
  await expect(page.locator('.step-count')).toHaveText('2/22');
});

test('wrapped text stays on the same character grid without source spaces', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(radioUrl + '?preview=screen#ch-7');
  const knob = page.locator('.knob');
  for (const width of [390, 426, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await knob.press('Home');
    const empty = await bounds(page, '.run');
    await knob.press('End');
    const rows = page.locator('.runs');
    expect(await rows.allTextContents()).toEqual([
      '愁愁愁',
      '沉沉辞辞伴伴水水更更是是默默修修火火',
      '出门看皆惊忙夏虫也为我今晚的康桥抽刀断流举杯销用了同种这个什么',
    ]);
    const filled = await bounds(page, '.run');
    expect(filled).toEqual(empty);
    const left = filled[0].x;
    for (const [i, slot] of filled.entries()) {
      const prev = filled[i - 1];
      const expected = prev && prev.y === slot.y ? prev.right : left;
      expect(Math.abs(slot.x - expected)).toBeLessThan(0.5);
    }
  }
});

test('narrow glass keeps all seven frequency bands readable', async ({ page }) => {
  await page.goto(radioUrl + '?preview=screen&stage=open#ch-26');
  await expect(page).toHaveURL(radioUrl + '?preview=screen&stage=open#ch-26');
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator('.knob').press('Home');
    await expect(page.locator('.ratio')).toHaveCount(7);
    await page.locator('.knob').press('End');
    await expect(page.locator('.band')).toHaveCount(7);
    await expect(page.locator('.band').first()).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.band').last()).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('frequency counts stay clear of the separator and the two answer buttons share a size', async ({
  page,
}) => {
  await page.goto(radioUrl + '?preview=screen#ch-14');
  const buttons = page.locator('.response button');
  for (const width of [320, 390, 800, 1366]) {
    await page.setViewportSize({ width, height: 760 });
    const [send, recall] = await buttons.evaluateAll((keys) =>
      keys.map((key) => getComputedStyle(key).fontSize),
    );
    expect(send).toBe(recall);
    const rows = await bounds(page, '.ratio');
    const counts = await bounds(page, '.pair');
    expect(counts).toHaveLength(2);
    for (const [i, count] of counts.entries()) expect(count.right).toBeLessThan(rows[i].right);
  }
});

test('long numbers keep the same rows of ten digits in the spectrum and the letter', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const groups = async () => {
    const boxes = await bounds(page, '.digit-groups > span:not(.glyph)');
    expect(boxes).toHaveLength(10);
    return new Set(boxes.map((box) => box.y)).size;
  };
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(radioUrl + '?preview=screen&stage=open#ch-14');
    const rows = await groups();
    expect(rows).toBe(width === 320 ? 5 : 2);
    await page.locator('.knob').press('End');
    expect(await groups()).toBe(rows);
    await submit(answerInput(page, 14), '古戈尔');
    await expect(page.locator('.power-digits')).toHaveText('1' + '0'.repeat(100));
    expect(await groups()).toBe(rows);
  }
});

test('the next cell reveals one group and the tuner can rewind without losing the high mark', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(stationUrl(14));
  await closeRules(page);
  const group = page.locator('.band[data-long-run] .runs');
  const next = page.getByRole('button', { name: /点亮下一组/ });
  await expect(group).toHaveText('');
  await expect(next).toHaveCount(1);
  await next.click();
  await expect(group).toHaveText('0'.repeat(100));
  await expect(group.locator('.run > span')).toHaveCount(10);
  await next.press('Enter');
  await expect(next).toBeFocused();
  await expect(page.locator('.step-count')).toHaveText('2/8');
  await page.locator('.knob').press('Home');
  await expect(group).toHaveText('');
  await expect(page.locator('.memory-label')).toHaveText('最远 2 格');
});
