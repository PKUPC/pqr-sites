import { expect, test, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import puzzles from '../../src/sites/three-elimination/puzzles.json' with { type: 'json' };
import { settleMotion } from './motion-utils';

const path = '/three-elimination/';
const storageKey = 'pqr:three-elimination:progress:v1';
const mainCompletionSeenKey = 'pqr:three-elimination:main-completion-seen:v1';
const completionSeenKey = 'pqr:three-elimination:completion-seen:v1';
const dlcPuzzles = puzzles.filter((puzzle) => puzzle.dlc);
const mainTotal = '80';
const dlcTotal = '41';

async function clickText(target: Locator, text: string) {
  await target.scrollIntoViewIfNeeded();
  const point = await target.evaluate((element, text) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (
      let node = walker.nextNode() as Text | null;
      node;
      node = walker.nextNode() as Text | null
    ) {
      const start = node.data.indexOf(text);
      if (start === -1) continue;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + text.length);
      const rect = range.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }
    throw new Error(`Missing click text: ${text}`);
  }, text);
  await target.page().mouse.click(point.x, point.y);
}

test('fifth edition: text clicks hide and restore whole multiples of three', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  const title = page.locator('.paper-title h1 [lang="en"]');
  const groupNumber = page.locator('.contacts .number-run');
  const hiddenNumbers = (selector: string) =>
    page
      .locator(selector)
      .evaluate((element) =>
        [...element.querySelectorAll('[data-multiple]')]
          .filter(
            (node) =>
              !node.closest('[data-question-hidden]') && getComputedStyle(node).opacity === '0',
          )
          .map((node) => node.textContent),
      );

  await title.click();
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await expect(groupNumber).toHaveText('649943168');
  await expect(groupNumber).toHaveCSS('white-space', 'nowrap');
  expect(await hiddenNumbers('.contacts')).toEqual([]);
  expect(await hiddenNumbers('.header-progress')).toEqual(['0', '0']);
  expect(await hiddenNumbers('#problem-6')).toEqual(['3']);
  expect(await hiddenNumbers('#problem-13')).toEqual(['15', '3']);
  expect(await hiddenNumbers('#question-35')).toEqual(['33']);

  await title.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  const card = page.locator('[data-puzzle-id="6"]');
  const input = card.locator('input');
  await input.fill('法语');
  await input.press('Enter');
  const toggle = card.locator('.question-proof-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await clickText(page.locator('.score-table [data-multiple]').filter({ hasText: /^3$/ }), '3');
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await clickText(page.locator('.running-counts').first(), '3');
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  await clickText(card.locator('.problem-attribution .number-run'), '3');
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await clickText(page.locator('.page-folio').filter({ hasText: /^3$/ }), '3');
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  await title.click();
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');

  const answer = page.locator('#answer-15');
  await answer.fill('3,628,800');
  await answer.press('Enter');
  await answer.blur();
  await expect(answer).toHaveValue('3,628,800');
  await expect(answer.locator('+ .answer-reading-value')).toBeVisible();
  expect(await hiddenNumbers('[data-puzzle-id="15"] .answer-field')).toEqual(['3,628,800']);

  const boardAnswer = page.locator('#answer-23');
  await boardAnswer.fill('数独');
  await boardAnswer.press('Enter');
  const board = page.locator('[data-puzzle-id="23"] .number-lines');
  expect(await hiddenNumbers('[data-puzzle-id="23"] .number-lines')).toEqual(
    puzzles.find((puzzle) => puzzle.id === 23)!.originalBoard,
  );
  const originalBounds = await board.boundingBox();
  await title.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  expect(await hiddenNumbers('[data-puzzle-id="23"] .number-lines')).toEqual([]);
  expect((await board.boundingBox())?.height).toBe(originalBounds?.height);
  await expect(board).toBeVisible();
  await expect(answer.locator('+ .answer-reading-value')).toBeHidden();

  await page.locator('#answer-1').fill('错误答案');
  await page.locator('[data-puzzle-id="1"] .submit').click();
  const feedback = page.locator('[data-puzzle-id="1"] .feedback-title');
  await expect(feedback).toHaveText('解答错误，请重试');
  await feedback.click();
  await page.locator('.reader-file-short').click();
  await page.locator('.opening', { hasText: '缩略' }).dblclick();
  await title.dblclick();
  await page.waitForTimeout(260);
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  const exampleNumber = page.locator('.opening .number-run');
  await clickText(exampleNumber, ':');
  await page.waitForTimeout(260);
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');
  await clickText(exampleNumber, '21');
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await title.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await card.locator('.question-change .number-run').filter({ hasText: /^75$/ }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.waitForTimeout(260);
  await expect(page.locator('html')).not.toHaveAttribute('data-hide-multiples');

  await page.keyboard.press('Alt+3');
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('fifth edition: paper glyphs use the intended embedded font faces', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Rendered font inspection uses the Chromium CSS protocol.');
  await page.goto(`${path}?preview=completion`);
  await page.getByRole('button', { name: '关闭' }).click();
  await page.evaluate(() => document.fonts.ready);
  const client = await page.context().newCDPSession(page);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument');
  const { nodeIds } = await client.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector:
      '.question-text, .problem-attribution, .proof-heading h4, .explanation, .paper-title h1, .section-heading, .answer-form label, .submit',
  });
  const rendered = await Promise.all(
    nodeIds.map(async (nodeId: number) => {
      const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
      return fonts;
    }),
  );
  expect(rendered.flat().filter((font) => !font.isCustomFont)).toEqual([]);
  for (const [selector, name] of [
    ['.paper-title h1', 'LMRoman10-Regular'],
    ['.abstract h2', 'NotoSerifSC-Bold'],
    ['.question-proof-toggle', 'PQRLMRoman10-Bold'],
    ['.proof-heading h4', 'FandolKai-Regular'],
    ['.proof-heading h4', 'PQRLMRoman10-Italic'],
  ]) {
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
    expect(fonts.map((font: { postScriptName: string }) => font.postScriptName)).toContain(name);
  }
  expect(
    await page
      .locator('.reader-page')
      .first()
      .evaluate((element) => getComputedStyle(element).fontSynthesis),
  ).toBe('none');
});

test('fifth edition: weighted score stays global, persists and fits every viewport', async ({
  page,
}, testInfo) => {
  await page.goto(path);
  await expect(page.getByRole('button', { name: '解题统计', exact: true })).toHaveCount(0);
  await expect(page.locator('.toolbar-progress')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const cover = page.locator('.reader-page').first();
  await expect(cover.locator('.paper-title .header-progress')).toContainText(`0 / ${mainTotal}`);
  await expect(cover.locator('.paper-title .header-progress')).toContainText(`0 / ${dlcTotal}`);
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, solved: [1, 6, 18, 19, 22, 26] }));
  }, storageKey);
  await page.reload();
  await expect(cover.locator('.paper-title .header-progress')).toContainText(`5 / ${mainTotal}`);
  await expect(page.locator('.problem.solved')).toHaveCount(2);
  await expect(page.locator('#answer-6')).toHaveValue('法语');
  const mainCards = page.locator('.page-problems[aria-labelledby="puzzle-title"] .problem');
  await expect(mainCards).toHaveCount(25);
  expect(await mainCards.getByRole('heading', { level: 3 }).allTextContents()).toEqual(
    puzzles
      .filter((puzzle) => !puzzle.dlc)
      .map(
        (puzzle, index) =>
          `题 ${index + 1}.（${puzzle.authors.join('，')}，${puzzle.difficulty}分）`,
      ),
  );
  for (const [id, question, original, answer, author, points] of [
    [39, '沙市是哪个省的地级市？', '三沙市是哪个省的地级市？', '海南', '真桐绯梨华', 2],
    [
      40,
      '“弟子，贤人”这句话是形容谁的？',
      '“弟子三千，贤人七十二”这句话是形容谁的？',
      '孔子',
      '星月荧火',
      3,
    ],
    [
      27,
      '旋转度后可以用来表示哪个星座的符号？',
      '69 旋转 90 度后可以用来表示哪个星座的符号？',
      '巨蟹座',
      '屑abandon',
      4,
    ],
  ] as const) {
    const card = page.locator(`[data-puzzle-id="${id}"]`);
    const questionText = card.locator('.question-text');
    await expect(questionText).toHaveText(question, { useInnerText: true });
    await expect(card.locator('.problem-attribution')).toHaveText(`（${author}，${points}分）`);
    await card.locator('input').fill(answer);
    await card.locator('input').press('Enter');
    await expect(questionText).toHaveText(original, { useInnerText: true });
    await expect(card.locator('.proof')).toHaveCount(0);
  }
  for (const [id, answer] of [
    [1, '金蝉遭贬'],
    [6, 'French'],
    [28, '小王子'],
    [29, '两个'],
  ] as const) {
    const input = page.locator(`#answer-${id}`);
    await input.fill(answer);
    await input.press('Enter');
    await input.press('Enter');
  }
  await expect(page.locator('.running-head').first()).toContainText('正篇 14/80 · DLC 5/41');
  await expect(cover.locator('.running-head')).toHaveCount(0);
  await expect(cover.locator('.paper-title .header-progress')).toContainText('14 / 80');
  await expect(cover.locator('.paper-title .header-progress')).toContainText('5 / 41');
  await expect(page.locator('[data-puzzle-id="1"] .problem-attribution')).toHaveText(
    '（Winfrid，2分）',
  );
  await page.locator('#author-filter').selectOption('CALS');
  await page.locator('#puzzle-sort').selectOption('hard');
  await expect(page.locator('.running-head').first()).toContainText('正篇 14/80 · DLC 5/41');
  await page.locator('#author-filter').selectOption('');
  await page.locator('#puzzle-sort').selectOption('original');
  await page.locator('#answer-1').fill('修改中的解答');
  await expect(page.locator('.running-head').first()).toContainText('正篇 14/80 · DLC 5/41');
  await page.reload();
  await expect(page.locator('#answer-6')).toHaveValue('French');
  await expect(page.locator('#answer-1')).toHaveValue('金蝉遭贬');
  await expect(cover.locator('.paper-title .header-progress')).toContainText('14 / 80');
  await expect(cover.locator('.paper-title .header-progress')).toContainText('5 / 41');
  for (const width of [1280, 851, 850, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const pageInput = page.getByRole('textbox', { name: '页码' });
    await pageInput.fill('2');
    await pageInput.press('Enter');
    const toolbarBox = (await page.locator('.reader-toolbar').boundingBox())!;
    const controlsBox = (await page.locator('.reader-controls').boundingBox())!;
    const viewportBox = (await page.locator('.reader-viewport').boundingBox())!;
    expect(controlsBox.x + controlsBox.width / 2).toBeCloseTo(width / 2, 0);
    expect(viewportBox.y).toBeCloseTo(toolbarBox.y + toolbarBox.height, 0);
    expect(viewportBox.y + viewportBox.height).toBeCloseTo(900, 0);
    expect(
      await page
        .locator('.reader-toolbar')
        .evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBeTruthy();
    await expect(page.locator('.running-head .progress-track')).toHaveCount(0);
    for (const header of await page.locator('.running-head').all()) {
      await expect(header).toContainText('正篇 14/80 · DLC 5/41');
      expect(
        await header.evaluate((element) => (element as HTMLElement).offsetHeight),
      ).toBeLessThanOrEqual(22);
    }
    await page.screenshot({
      path: `.agents/local/three-elimination-${testInfo.project.name}-compact-header-${width}.png`,
    });
  }
  await page.getByLabel('缩放', { exact: true }).selectOption('125');
  await expect(page.locator('.running-head').first()).toContainText('正篇 14/80 · DLC 5/41');
  await page.getByLabel('缩放', { exact: true }).selectOption('fit');
});

for (const [lastId, originalQuestion] of [
  [
    6,
    '为了表达 75 这个数，在英语里会用 seventy 和 five 两个词，在哪种语言里会用 soixante 和 quinze 两个词？',
  ],
  [28, '小行星 B612 是哪一位虚构角色的家？'],
] as const) {
  test(`fifth edition: final question ${lastId} is presented before delayed completion`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.addInitScript(
      ({ key, ids, priorMainKey }) => {
        localStorage.setItem(key, JSON.stringify({ version: 1, solved: ids }));
        if (priorMainKey) localStorage.setItem(priorMainKey, '1');
      },
      {
        key: storageKey,
        ids: puzzles
          .filter((puzzle) => puzzle.id !== lastId && (lastId !== 6 || puzzle.id !== 38))
          .map((puzzle) => puzzle.id),
        priorMainKey: lastId === 28 ? mainCompletionSeenKey : null,
      },
    );
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const dialog = page.getByRole('dialog');
    if (lastId === 6) {
      const dlcAnswer = page.locator('#answer-38');
      await dlcAnswer.fill('落');
      await dlcAnswer.press('Enter');
      await expect(page.locator('.running-head').first()).toContainText(`DLC ${dlcTotal}/41`);
      await page.waitForTimeout(750);
      await expect(dialog).toBeHidden();
    }
    const input = page.locator(`#answer-${lastId}`);
    const card = page.locator(`[data-puzzle-id="${lastId}"]`);
    const puzzle = puzzles.find((puzzle) => puzzle.id === lastId)!;
    await input.fill([puzzle.answers].flat()[0]);
    await page.clock.pauseAt(new Date('2026-01-01T01:00:00Z'));
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('解答正确');
    await expect(card.locator('.question-text')).toHaveText(originalQuestion, {
      useInnerText: true,
    });
    const target = card.locator(puzzle.explanation ? '.proof-heading' : '.feedback');
    await expect(target).toBeVisible();
    const frameMs = 16;
    await expect
      .poll(
        async () => {
          await page.clock.runFor(frameMs);
          return target.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const viewport = element.closest('.reader-viewport')!.getBoundingClientRect();
            return Math.max(viewport.top - box.top, box.bottom - viewport.bottom);
          });
        },
        { message: 'Final feedback should fit vertically inside the reader viewport' },
      )
      .toBeLessThanOrEqual(1);
    const frame = card.locator('xpath=ancestor::*[contains(@class, "page-frame")]');
    const frameBox = (await frame.boundingBox())!;
    const sheetBox = (await frame.locator('.reader-page').boundingBox())!;
    expect(frameBox.height).toBeGreaterThanOrEqual(sheetBox.height - 1);
    await expect(dialog).toBeHidden();
    // Scrolling may have completed anywhere within the last sampled frame.
    await page.clock.runFor(600 - frameMs);
    await expect(dialog).toBeHidden();
    await page.clock.resume();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('全部题目。');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(input).toBeFocused();
    await input.press('Enter');
    await page.waitForTimeout(750);
    await expect(dialog).toBeHidden();
    await expect(page.locator('.running-head').first()).toContainText(
      `正篇 ${mainTotal}/80 · DLC ${dlcTotal}/41`,
    );
  });
}

test('fifth edition: chapter three paginates DLC questions and preserves their progress', async ({
  page,
}, testInfo) => {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  const chapter = page.locator('.reader-page').filter({ has: page.locator('#dlc-title') });
  const dlcPages = page.locator('.page-problems[aria-labelledby="dlc-title"]');
  const dlcCards = dlcPages.locator('.problem');
  const card = page.locator('[data-puzzle-id="28"]');
  await expect(chapter.locator('.section-heading')).toHaveText('3 DLC');
  await expect.poll(() => dlcPages.count()).toBeGreaterThan(1);
  await expect(dlcCards).toHaveCount(11);
  await expect(dlcCards.filter({ has: page.locator('#problem-27') })).toHaveCount(0);
  await expect(page.locator('.problem')).toHaveCount(puzzles.length);
  expect(
    await dlcCards.evaluateAll((cards) =>
      cards.map((card) => Number(card.getAttribute('data-puzzle-id'))),
    ),
  ).toEqual(dlcPuzzles.map((puzzle) => puzzle.id));
  const question = card.locator('.question-text');
  await expect(question).toHaveText('小行星 B 是哪一位虚构角色的家？', { useInnerText: true });
  await expect(card.locator('.problem-attribution')).toHaveText('（DOxide，2分）');
  await expect(page.locator('.header-progress')).toContainText(`0 / ${mainTotal}`);
  const input = card.locator('input');
  await input.fill('错误答案');
  await input.press('Enter');
  await expect(card.locator('.feedback-title')).toHaveText('解答错误，请重试');
  await input.fill('小王子');
  await input.press('Enter');
  await expect(card.locator('.feedback-title')).toHaveText('解答正确');
  await expect(question).toHaveText('小行星 B612 是哪一位虚构角色的家？', { useInnerText: true });
  await expect(card.locator('.proof')).toHaveCount(0);
  await input.fill(' 小王子 ');
  await input.press('Enter');
  await expect(page.locator('.header-progress')).toContainText('2 / 41');
  await expect(page.locator('.header-progress')).toContainText(`0 / ${mainTotal}`);
  await page.locator('#author-filter').selectOption('CALS');
  await expect(page.locator('#dlc-title')).toHaveCount(0);
  await page.locator('#author-filter').selectOption('DOxide');
  await expect(page.locator('.problem:visible')).toHaveCount(1);
  await expect(input).toHaveValue(' 小王子 ');
  await page.locator('#author-filter').selectOption('');
  await expect(card).toHaveClass(/solved/);
  const rebus = dlcCards.filter({ has: page.getByRole('table') });
  for (const author of ['Winfrid', 'flowers@Abyssal Puzzle']) {
    await page.locator('#author-filter').selectOption(author);
    await expect(rebus.locator('.problem-attribution')).toHaveText(
      '（Winfrid，flowers@Abyssal Puzzle，5分）',
    );
  }
  await expect(rebus.getByRole('table', { name: '题目字谜' })).not.toContainText('369');
  await rebus.locator('input').fill('落');
  await rebus.locator('input').press('Enter');
  await expect(rebus.getByRole('table', { name: '完整字谜' })).toContainText('369');
  await expect(rebus.getByRole('table', { name: '完整字谜' })).toContainText('708');
  await expect(rebus.locator('.explanation')).toContainText('七零八落');
  await page.reload();
  await expect(input).toHaveValue(' 小王子 ');
  await expect(page.locator('.header-progress')).toContainText('7 / 41');
  await input.focus();
  await page.screenshot({
    path: `.agents/local/three-elimination-${testInfo.project.name}-dlc.png`,
  });
});

test('fifth edition: narrow reader toolbar keeps all tools expanded without overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(path);
  const toolbar = page.locator('.reader-toolbar');
  const zoom = page.getByLabel('缩放', { exact: true });
  for (const width of [320, 390, 600, 601]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole('button', { name: '更多阅读工具' })).toHaveCount(0);
    await expect(zoom).toBeVisible();
    await expect(toolbar.getByRole('button')).toHaveCount(4);
    await expect(toolbar.getByRole('link', { name: '返回 PQR 存档首页' })).toBeVisible();
    expect(
      await toolbar.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBeTruthy();
    await zoom.selectOption('125');
    await expect(zoom).toHaveValue('125');
    await zoom.selectOption('fit');
  }
  await expect(page.locator('#reader-zoom')).toHaveCount(1);
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(page.getByRole('textbox', { name: '页码' })).toHaveValue('2');
});

test('fifth edition: reader navigation and zoom preserve the current page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  const pageNumber = page.getByRole('textbox', { name: '页码' });
  await expect.poll(() => page.locator('.page-frame').count()).toBeGreaterThan(2);
  const totalPages = await page.locator('.page-frame').count();
  await expect(pageNumber).toHaveValue('1');
  await expect(page.getByRole('button', { name: '上一页' })).toBeDisabled();
  await expect(page.locator('#rules')).toContainText('题目中所隐去的数均为 3 的倍数');
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(pageNumber).toHaveValue('2');
  const firstFrame = page.locator('.page-frame').first();
  const pageWidth = await page
    .locator('.reader-page')
    .first()
    .evaluate((element) => (element as HTMLElement).offsetWidth);
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(pageWidth * 1.5, 0);
  const initialWidth = (await firstFrame.boundingBox())!.width;
  const zoom = page.getByLabel('缩放', { exact: true });
  await zoom.selectOption('100');
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth, 0);
  await expect(page.getByRole('button', { name: '放大' })).toBeEnabled();
  await page.getByRole('button', { name: '放大' }).click();
  await expect(zoom).toHaveValue('125');
  await expect(pageNumber).toHaveValue('2');
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth * 1.25, 0);
  await page.getByRole('button', { name: '缩小' }).click();
  await expect(zoom).toHaveValue('100');
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth, 0);
  for (const percentage of [75, 150]) {
    await zoom.selectOption(String(percentage));
    await expect
      .poll(async () => (await firstFrame.boundingBox())!.width)
      .toBeCloseTo((initialWidth * percentage) / 100, 0);
    await expect(pageNumber).toHaveValue('2');
    expect(await page.getByRole('button', { name: '缩小' }).isEnabled()).toBe(percentage > 75);
    expect(await page.getByRole('button', { name: '放大' }).isEnabled()).toBe(percentage < 150);
  }
  await zoom.selectOption('fit');
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth, 0);
  await expect(pageNumber).toHaveValue('2');
  await pageNumber.fill(String(totalPages));
  await pageNumber.press('Enter');
  await expect(pageNumber).toHaveValue(String(totalPages));
  await expect(page.getByRole('button', { name: '下一页' })).toBeDisabled();
  await pageNumber.fill('100');
  await pageNumber.press('Enter');
  await expect(pageNumber).toHaveValue(String(totalPages));
  await pageNumber.fill('2');
  await pageNumber.press('Enter');
  await page.locator('#author-filter').selectOption('CALS');
  await expect(page.locator('.page-frame')).toHaveCount(2);
  await expect(pageNumber).toHaveValue('2');
  await expect(page.getByRole('button', { name: '下一页' })).toBeDisabled();
});

test('fifth edition: pages pack short questions and preserve drafts through reflow', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.locator('.reader-question-page').count()).toBeGreaterThan(1);
  const sheets = page.locator('.reader-question-page');
  expect(await sheets.count()).toBeLessThanOrEqual(6);
  expect(await sheets.first().locator('.problem').count()).toBeGreaterThanOrEqual(7);
  const pageCounts = [];
  for (const sheet of await sheets.all()) {
    const box = (await sheet.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(box.width * Math.SQRT2 + 2);
    pageCounts.push(await sheet.locator('.problem').count());
  }
  console.log(`${testInfo.project.name}: question counts per page ${pageCounts.join(', ')}`);
  expect(
    await page
      .locator('.problem')
      .evaluateAll((elements) =>
        elements.map((element) => Number((element as HTMLElement).dataset.puzzleId)),
      ),
  ).toEqual(puzzles.map((puzzle) => puzzle.id));
  await page.getByRole('button', { name: '下一页' }).click();
  await page.screenshot({
    path: `.agents/local/three-elimination-${testInfo.project.name}-dense-1280.png`,
  });
  await page.locator('#answer-1').fill('金蝉遭贬');
  await page.locator('#answer-1').press('Enter');
  await page.locator('[data-puzzle-id="1"] .question-text').click();
  const draft = page.locator('#answer-8');
  await draft.fill('保留这份草稿');
  await draft.evaluate((element) => (element as HTMLInputElement).setSelectionRange(2, 4));
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(draft).toHaveValue('保留这份草稿');
  await expect(draft).toBeFocused();
  expect(
    await draft.evaluate((element) => [
      (element as HTMLInputElement).selectionStart,
      (element as HTMLInputElement).selectionEnd,
    ]),
  ).toEqual([2, 4]);
  await expect(page.locator('[data-puzzle-id="1"] .proof-body')).toBeHidden();
  await page.locator('#author-filter').selectOption('CALS');
  await expect(page.locator('.problem:visible')).toHaveCount(2);
  await page.locator('#author-filter').selectOption('');
  await expect(draft).toHaveValue('保留这份草稿');
  await page.locator('#puzzle-sort').selectOption('hard');
  await expect(draft).toHaveValue('保留这份草稿');
  await expect(page.locator('.problem').first()).toHaveAttribute('data-puzzle-id', '24');
  await expect(page.locator('.header-progress')).toContainText('2 / 80');
});

test('fifth edition: static entry, metadata, assets and home link', async ({ browser, page }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto(path);
  await expect(staticPage).toHaveTitle(/三消Quiz/);
  await expect(staticPage.locator('link[rel=canonical]')).toHaveAttribute(
    'href',
    `https://pqr.pkupuzzle.art${path}`,
  );
  await expect(staticPage.locator('noscript')).toBeVisible();
  await context.close();
  await page.goto('/');
  await page.locator(`a[href="${path}"]`).click();
  await page.waitForURL(`**${path}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toHaveText('三消Quiz');
  await expect(page.locator('.problem')).toHaveCount(puzzles.length);
  for (const asset of ['og-image.png', 'favicon.ico', 'favicon.png', 'apple-touch-icon.png']) {
    expect((await page.request.get(`${path}${asset}`)).ok()).toBeTruthy();
  }
});

test('fifth edition: solution feedback, original question, persistence, filter and sort', async ({
  page,
}) => {
  await page.goto(path);
  const card = page.locator('[data-puzzle-id="1"]');
  const input = card.locator('input');
  await input.press('Enter');
  await expect(card.locator('.feedback-title')).toHaveText('请输入解答');
  await expect(card.locator('.proof')).toHaveCount(0);
  await input.fill('错误答案');
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveValue('错误答案');
  await expect(input).toBeFocused();
  await expect(card.locator('.feedback-title')).toHaveText('解答错误，请重试');
  await expect(card).toHaveAttribute('data-feedback', 'incorrect');
  const question = card.locator('.question-text');
  const masked = '难的第一难是什么？';
  const original = '九九八十一难的第一难是什么？';
  await expect(question).toHaveText(masked, { useInnerText: true });
  await input.fill('金蝉遭贬');
  await expect(card.locator('.feedback')).toBeEmpty();
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await input.press('Enter');
  await expect(card.locator('.feedback-title')).toHaveText('解答正确');
  await expect(card).toHaveAttribute('data-feedback', 'correct');
  await expect(input).toHaveValue('金蝉遭贬');
  await expect(input).toBeEditable();
  await expect(question).toHaveText(original, { useInnerText: true });
  await expect(card.locator('.proof')).toHaveCount(0);
  const toggle = card.locator('.question-proof-toggle');
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS('outline-style', 'none');
  await expect(toggle).toHaveCSS('text-decoration-line', 'underline');
  await page.keyboard.press('Space');
  await expect(question).toHaveText(masked, { useInnerText: true });
  await page.keyboard.press('Enter');
  await expect(question).toHaveText(original, { useInnerText: true });
  await input.fill('金蝉子遭贬');
  await input.press('Enter');
  await expect(input).toHaveValue('金蝉子遭贬');
  await expect(page.locator('.header-progress')).toContainText('2 / 80');
  const deepThought = page.locator('[data-puzzle-id="13"] input');
  await deepThought.fill('  deep thought  ');
  await deepThought.press('Enter');
  await page.reload();
  await expect(page.locator('.header-progress')).toContainText('5 / 80');
  await expect(card).toHaveClass(/solved/);
  await expect(question).toHaveText(original, { useInnerText: true });
  await expect(input).toHaveValue('金蝉子遭贬');
  await expect(deepThought).toHaveValue('  deep thought  ');
  await expect(input).toBeEditable();
  await expect(card.locator('.feedback')).toBeEmpty();
  await expect(card.locator('.submit')).toHaveText('核对');
  await page.locator('#author-filter').selectOption('CALS');
  await expect(page.locator('.problem:visible')).toHaveCount(2);
  await page.locator('#author-filter').selectOption('');
  await page.locator('#puzzle-sort').selectOption('hard');
  await expect(page.locator('.problem').first()).toHaveAttribute('data-puzzle-id', '24');
  await page.locator('#puzzle-sort').selectOption('original');
  await expect(page.locator('.problem').first()).toHaveAttribute('data-puzzle-id', '39');
});

test('fifth edition: whole number rows disappear and spatial originals restore after solving', async ({
  page,
}) => {
  await page.goto(path);
  const board = page.locator('[data-puzzle-id="23"]');
  await expect(board.locator('.number-lines')).toHaveCount(0);
  await expect(board.locator('table')).toHaveCount(0);
  const original = puzzles.find((puzzle) => puzzle.id === 23)!.originalBoard!;
  expect(original.every((row) => Number(row) % 3 === 0)).toBeTruthy();
  for (const row of original) await expect(board).not.toContainText(row);
  await board.locator('input').fill('数独');
  await board.locator('input').press('Enter');
  expect(await board.locator('.number-lines > div').allTextContents()).toEqual(original);
  await board.locator('.number-lines').click();
  await expect(board.locator('.number-lines')).toBeHidden();
  const rebus = page.locator('[data-puzzle-id="38"]');
  expect(await rebus.locator('td').allTextContents()).toEqual([
    '151',
    '10',
    '空白',
    '=',
    '空白',
    '？',
  ]);
  await rebus.locator('input').fill('落');
  await rebus.locator('input').press('Enter');
  expect(await rebus.locator('.problem-question td').allTextContents()).toEqual([
    '151',
    '10',
    '369',
    '=',
    '708',
    '？',
  ]);
  await rebus.locator('.question-proof-toggle').press('Space');
  await expect(rebus.getByRole('table', { name: '题目字谜' })).not.toContainText('369');
  await expect(rebus.locator('.proof-body')).toBeHidden();
  await expect(rebus.locator('.source-note')).toHaveText('原题来自《哈基谜》');
});

for (const width of [1280, 390, 320]) {
  test(`fifth edition: verdict blocks and editable solutions remain usable at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: '下一页' }).click();
    const card = page.locator('[data-puzzle-id="6"]');
    const input = card.getByRole('textbox', { name: '第 7 题的解答' });
    const button = card.locator('.submit');
    await expect(button).toHaveText('核对');
    const normalButton = (await button.boundingBox())!;
    const normalButtonColor = await button.evaluate((element) => getComputedStyle(element).color);
    const normalButtonBg = await button.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    const idleField = await input.evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.screenshot({
      path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-normal-${width}.png`,
    });
    if (width === 1280)
      await card.screenshot({
        path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-normal-card.png`,
      });
    await input.focus();
    expect(await input.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(
      idleField,
    );
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('请输入解答');
    await expect(button).toHaveText('核对');
    const emptyFeedback = (await card.locator('.feedback-message').boundingBox())!;
    await input.fill('错误答案');
    await expect(card.locator('.feedback')).toBeEmpty();
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    await card.getByRole('button', { name: '核对', exact: true }).click();
    await page.clock.runFor(100);
    await expect(card.locator('.feedback-title')).toHaveText('解答错误，请重试');
    await expect(button).toHaveText('核对');
    await card.locator('.problem-question').hover();
    const wrongButton = (await button.boundingBox())!;
    const wrongFeedback = (await card.locator('.feedback-message').boundingBox())!;
    expect(wrongButton.width).toBeCloseTo(normalButton.width, 0);
    expect(wrongButton.height).toBeCloseTo(normalButton.height, 0);
    expect(wrongFeedback.height).toBeCloseTo(emptyFeedback.height, 0);
    expect(await button.evaluate((element) => getComputedStyle(element).color)).toBe(
      normalButtonColor,
    );
    const wrongInputBg = await input.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(wrongInputBg).not.toBe(normalButtonBg);
    expect(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
      wrongInputBg,
    );
    const wrongColor = await input.evaluate(
      (element) => getComputedStyle(element).borderBottomColor,
    );
    expect(
      await card
        .locator('.feedback-message')
        .evaluate((element) => getComputedStyle(element).borderLeftColor),
    ).toBe(wrongColor);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('错误答案');
    await expect(card.locator('.proof')).toHaveCount(0);
    expect(await card.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(
      0,
    );
    await page.screenshot({
      path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-wrong-${width}.png`,
    });
    if (width === 1280)
      await card.screenshot({
        path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-wrong-card.png`,
      });
    await page.clock.resume();
    await input.fill('法语');
    await expect(button).toHaveText('核对');
    await expect(card.locator('.feedback')).toBeEmpty();
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    await input.press('Enter');
    await page.clock.runFor(100);
    await expect(card.locator('.feedback-title')).toHaveText('解答正确');
    await expect(input).toHaveValue('法语');
    await expect(input).toBeEditable();
    await expect(card.locator('.proof-body')).toBeVisible();
    await expect(card.getByRole('heading', { name: '解析.' })).toBeVisible();
    await expect(input).toBeFocused();
    await expect(button).toHaveText('核对');
    const correctButton = (await button.boundingBox())!;
    expect(correctButton.width).toBeCloseTo(normalButton.width, 0);
    expect(correctButton.height).toBeCloseTo(normalButton.height, 0);
    expect(await button.evaluate((element) => getComputedStyle(element).color)).toBe(
      normalButtonColor,
    );
    const correctInputBg = await input.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(correctInputBg).not.toBe(wrongInputBg);
    expect(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
      correctInputBg,
    );
    const correctColor = await input.evaluate(
      (element) => getComputedStyle(element).borderBottomColor,
    );
    expect(correctColor).not.toBe(wrongColor);
    expect(
      await card
        .locator('.feedback-message')
        .evaluate((element) => getComputedStyle(element).borderLeftColor),
    ).toBe(correctColor);
    const annotation = (await card.locator('.feedback-message').boundingBox())!;
    const displayScale = await card.evaluate(
      (element) =>
        new DOMMatrixReadOnly(getComputedStyle(element.closest('.reader-page')!).transform).a,
    );
    const proofTitle = (await card.getByRole('heading', { name: '解析.' }).boundingBox())!;
    const answerLabel = (await card.locator('.answer-form label').boundingBox())!;
    expect(annotation.height).toBeCloseTo(wrongFeedback.height, 0);
    expect(annotation.height).toBeGreaterThanOrEqual(40 * displayScale);
    expect(annotation.height).toBeLessThanOrEqual(44 * displayScale);
    expect(annotation.x).toBeCloseTo(answerLabel.x, 0);
    expect(proofTitle.x).toBeCloseTo(answerLabel.x, 0);
    if (width < 600) {
      expect((await card.locator('.submit').boundingBox())!.height).toBe(34);
    }
    await page.screenshot({
      path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-correct-${width}.png`,
    });
    if (width === 1280)
      await card.screenshot({
        path: `.agents/local/three-elimination-${testInfo.project.name}-verdict-correct-card.png`,
      });
    await page.clock.runFor(2300);
    await expect(card.locator('.feedback')).toBeEmpty();
    await expect(card.locator('.proof-body')).toBeVisible();
    await page.clock.resume();
    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    const questionArea = card.locator('.problem-question');
    const question = questionArea.locator('.question-text');
    const attribution = questionArea.locator('.problem-attribution');
    await attribution.hover();
    await expect(questionArea).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(question).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await clickText(attribution, 'Clash');
    await expect(card.locator('.question-proof-toggle')).toHaveAttribute('aria-expanded', 'true');
    await question.getByText('75', { exact: true }).hover();
    await expect(question).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(questionArea).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await question.click();
    await expect(card.locator('.question-proof-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(card.locator('.question-proof-toggle')).toBeFocused();
    await expect(card.locator('.question-proof-toggle')).toHaveCSS('outline-style', 'none');
    await expect(card.locator('.proof-heading')).toBeHidden();
    await input.fill('错误答案');
    await expect(card.locator('.feedback')).toBeEmpty();
    await expect(button).toHaveText('核对');
    await expect(page.locator('.header-progress')).toContainText('3 / 80');
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('解答错误，请重试');
    await expect(page.locator('.header-progress')).toContainText('3 / 80');
    await expect(card.locator('.proof-body')).toBeHidden();
    await input.fill(' 法语 ');
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('解答正确');
    await expect(input).toHaveValue(' 法语 ');
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('解答正确');
    await expect(card.locator('.proof-body')).toBeVisible();
    await expect(card.locator('.question-proof-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.header-progress')).toContainText('3 / 80');
    await input.fill('');
    await input.press('Enter');
    await expect(card.locator('.feedback-title')).toHaveText('请输入解答');
    await expect(button).toHaveText('核对');
    await expect(input).toHaveValue('');
    await expect(card.locator('.proof-body')).toBeVisible();
    await expect(page.locator('.header-progress')).toContainText('3 / 80');
    const viewport = page.locator('.reader-viewport');
    expect(
      await viewport.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBeTruthy();
    const frames = await page.locator('.page-frame').all();
    for (let index = 1; index < frames.length; index++) {
      const previous = (await frames[index - 1].boundingBox())!;
      const current = (await frames[index].boundingBox())!;
      expect(current.y).toBeGreaterThan(previous.y + previous.height);
    }
  });
}

test('fifth edition: main and full completion persist across reloads and restore keyboard focus', async ({
  page,
}) => {
  async function solvePart(part: typeof puzzles) {
    for (const puzzle of part) {
      const input = page.locator(`#answer-${puzzle.id}`);
      await input.fill([puzzle.answers].flat()[0]);
      await input.press('Enter');
    }
    await settleMotion(page.locator(`[data-puzzle-id="${part.at(-1)!.id}"]`));
  }
  await page.goto(path);
  await solvePart(puzzles.filter((puzzle) => !puzzle.dlc));
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('全部正篇');
  expect(await page.evaluate((key) => localStorage.getItem(key), mainCompletionSeenKey)).toBe('1');
  expect(await page.evaluate((key) => localStorage.getItem(key), completionSeenKey)).toBeNull();
  await page.reload();
  await expect(page.locator('.problem.solved')).toHaveCount(puzzles.length - dlcPuzzles.length);
  await page.waitForTimeout(750);
  await expect(dialog).toBeHidden();

  await solvePart(dlcPuzzles);
  await expect(page.locator('.running-head').first()).toContainText(
    `正篇 ${mainTotal}/80 · DLC ${dlcTotal}/41`,
  );
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('全部题目。');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator(`#answer-${puzzles.at(-1)!.id}`)).toBeFocused();
  await page.reload();
  await expect(page.locator('.problem.solved')).toHaveCount(puzzles.length);
  await page.waitForTimeout(750);
  await expect(dialog).toBeHidden();
  await expect(page.locator('.completion-hint')).toHaveText('↑ 点这里查看通关页面！');
  expect(await page.evaluate((key) => localStorage.getItem(key), completionSeenKey)).toBe('1');
  await page.locator('.completion-hint').click();
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.locator('.completion-hint')).toBeFocused();
  await page.evaluate((key) => localStorage.removeItem(key), mainCompletionSeenKey);
  const returnVisit = await page.context().newPage();
  await page.close();
  await returnVisit.goto(path);
  await returnVisit.waitForTimeout(750);
  await expect(returnVisit.getByRole('dialog')).toBeHidden();
  await expect(returnVisit.locator('.completion-hint')).toBeVisible();
  await returnVisit.close();
});

test('fifth edition: completion artwork loops only after the last DLC answer', async ({ page }) => {
  const last = dlcPuzzles.at(-1)!;
  await page.addInitScript(
    ({ key, mainSeenKey, ids }) => {
      localStorage.setItem(key, JSON.stringify({ version: 1, solved: ids }));
      localStorage.setItem(mainSeenKey, '1');
    },
    {
      key: storageKey,
      mainSeenKey: mainCompletionSeenKey,
      ids: puzzles.filter((puzzle) => puzzle.id !== last.id).map(({ id }) => id),
    },
  );
  await page.goto(path);
  await page.locator('.completion-hint').click();
  const dialog = page.getByRole('dialog');
  const canvas = dialog.locator('canvas');
  const artwork = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await expect(dialog).toContainText('欢迎继续挑战 DLC。');
  await page.evaluate(() => document.fonts.ready);
  const first = await artwork();
  await page.waitForTimeout(250);
  expect(await artwork()).toBe(first);

  await dialog.getByRole('button', { name: '关闭' }).click();
  const input = page.locator(`#answer-${last.id}`);
  await input.fill([last.answers].flat()[0]);
  await input.press('Enter');
  await expect(dialog).toContainText('全部题目。');
  await expect.poll(artwork).not.toBe(first);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(artwork).toBe(first);
});

test('fifth edition: completion preview preserves progress and dialog accessibility', async ({
  page,
}) => {
  await page.goto(`${path}?preview=completion`);
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBeNull();
  expect(await page.evaluate((key) => localStorage.getItem(key), mainCompletionSeenKey)).toBeNull();
  expect(await page.evaluate((key) => localStorage.getItem(key), completionSeenKey)).toBeNull();
  await settleMotion(page.locator('.document-reader'));
  await settleMotion(page.getByRole('dialog'));
  const artwork = page.getByRole('img', { name: '举着 100 分牌微笑的红发角色彩色字符画' });
  await expect(artwork).toBeVisible();
  expect(
    await artwork.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      return (
        canvas.width > 100 &&
        canvas.height > 100 &&
        pixels.some((value, index) => index % 4 !== 3 && value < 240)
      );
    }),
  ).toBeTruthy();
  const result = await new AxeBuilder({ page })
    .exclude('[data-base-ui-focus-guard]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.locator(`#answer-${puzzles[0].id}`)).toBeFocused();
});

test('fifth edition: the last main answer opens completion and unlocks the score table', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.addInitScript(
    ({ key, ids }) => {
      localStorage.setItem(key, JSON.stringify({ version: 1, solved: ids }));
    },
    {
      key: storageKey,
      ids: puzzles.filter((puzzle) => !puzzle.dlc && puzzle.id !== 25).map((puzzle) => puzzle.id),
    },
  );
  await page.goto(path);
  const dialog = page.getByRole('dialog');
  const scoreTrigger = page.locator('.header-progress-trigger');
  await expect(scoreTrigger).toHaveCount(0);
  const answer = page.locator('#answer-25');
  await answer.fill('格罗滕迪克');
  await page.clock.pauseAt(new Date('2026-01-01T01:00:00Z'));
  await answer.press('Enter');
  await page.clock.runFor(1000);
  await page.clock.resume();
  await expect(page.locator('[data-puzzle-id="25"] .feedback-title')).toHaveText('解答正确');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('全部正篇，欢迎继续挑战 DLC。');
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(answer).toBeFocused();
  await expect(scoreTrigger).toBeVisible();
  await expect(dialog).toBeHidden();
  const scoreMultiple = page.locator('.score-table [data-multiple]');
  await scoreTrigger.hover();
  await expect(scoreTrigger).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(scoreMultiple).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await clickText(scoreMultiple, '0');
  await expect(page.locator('html')).toHaveAttribute('data-hide-multiples', '');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('Alt+3');
  await scoreTrigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.completion-score')).toHaveText(
    `正篇 ${mainTotal} / ${mainTotal} 分 · DLC 0 / ${dlcTotal} 分`,
  );
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(dialog).toBeHidden();
  await expect(scoreTrigger).toBeFocused();
  expect(await page.evaluate((key) => localStorage.getItem(key), mainCompletionSeenKey)).toBe('1');
  expect(await page.evaluate((key) => localStorage.getItem(key), completionSeenKey)).toBeNull();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const hint = page.locator('.completion-hint');
    await expect(hint).toBeVisible();
    const score = page.locator('.header-progress');
    expect(
      await score.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBeTruthy();
    await hint.click();
    await expect(dialog).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const description = dialog.locator('.completion-description');
    const clauses = description.locator(':scope > span');
    await expect(clauses).toHaveText(['你已经解出《三消Quiz》的全部正篇，', '欢迎继续挑战 DLC。']);
    const [first, second] = await clauses.evaluateAll((elements) =>
      elements.map((element) => {
        const { top, height } = element.getBoundingClientRect();
        return { top, height, lineHeight: parseFloat(getComputedStyle(element).lineHeight) };
      }),
    );
    expect(first.height, `first clause at ${width}px`).toBeLessThanOrEqual(first.lineHeight + 1);
    expect(second.height, `second clause at ${width}px`).toBeLessThanOrEqual(second.lineHeight + 1);
    if (width === 1280) expect(second.top).toBeCloseTo(first.top, 0);
    else expect(second.top).toBeGreaterThanOrEqual(first.top + first.height - 1);
    await page.keyboard.press('Escape');
    await expect(hint).toBeFocused();
  }
});

test('fifth edition: desktop and narrow layouts remain readable and accessible', async ({
  page,
}, testInfo) => {
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('17px "Latin Modern"'))).toBeTruthy();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
    await page.screenshot({
      path: `.agents/local/three-elimination-${testInfo.project.name}-${width}.png`,
    });
    for (const id of [39, 6, 11, 40, 27, 23, 38]) {
      const card = page.locator(`[data-puzzle-id="${id}"]`);
      expect(
        await card.evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBeTruthy();
    }
    const footerLayouts = await page.locator('.reader-page').evaluateAll((sheets) =>
      sheets.map((sheet) => {
        const paper = sheet.getBoundingClientRect();
        const footer = sheet.querySelector('.page-footer')!.getBoundingClientRect();
        const folio = sheet.querySelector('.page-folio')!.getBoundingClientRect();
        const content = sheet
          .querySelector('.page-problems, .introduction')!
          .getBoundingClientRect();
        return {
          centered: Math.abs(folio.x + folio.width / 2 - (paper.x + paper.width / 2)) < 1,
          clearance: footer.top - content.bottom,
          fits: footer.left >= paper.left && footer.right <= paper.right,
          overflows: footer.width < sheet.querySelector('.page-footer')!.scrollWidth,
        };
      }),
    );
    for (const footer of footerLayouts) {
      expect(footer.centered).toBeTruthy();
      expect(footer.clearance).toBeGreaterThanOrEqual(20);
      expect(footer.fits).toBeTruthy();
      expect(footer.overflows).toBeFalsy();
    }
  }
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
});
