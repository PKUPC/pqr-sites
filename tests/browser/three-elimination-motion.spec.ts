import { expect, test } from '@playwright/test';
import puzzles from '../../src/sites/three-elimination/puzzles.json' with { type: 'json' };
import { settleMotion } from './motion-utils';

const path = '/three-elimination/';

for (const width of [1280, 390]) {
  test(`fifth edition motion: text opens a gap, then fills it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('[data-puzzle-id="6"]');
    const input = card.locator('input');
    await input.fill('法语');
    await input.scrollIntoViewIfNeeded();
    const { first, middle, last } = await card.evaluate(async (element) => {
      const restored = element.querySelector('.question-change')!;
      const following = document.createRange();
      following.setStart(restored.nextSibling!, 0);
      following.setEnd(restored.nextSibling!, 1);
      const read = () => ({
        x: following.getBoundingClientRect().x,
        opacity: Number(getComputedStyle(restored).opacity),
      });
      const first = read();
      const transitions = await new Promise<Animation[]>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(restored.getAnimations());
        });
        observer.observe(restored, { attributeFilter: ['data-question-hidden'] });
        element.querySelector('form')!.requestSubmit();
      });
      for (const transition of transitions) {
        transition.pause();
        transition.currentTime = 80;
      }
      const middle = read();
      transitions.forEach((transition) => transition.finish());
      return { first, middle, last: read() };
    });
    expect(middle.x).toBeGreaterThan(first.x + 1);
    expect(middle.x).toBeLessThan(last.x - 1);
    expect(middle.opacity).toBe(0);
    expect(last.opacity).toBe(1);
    const body = card.locator('.proof-body');
    const toggle = card.locator('.question-proof-toggle');
    await toggle.evaluate(async (element) => {
      (element as HTMLButtonElement).click();
      await new Promise((resolve) => setTimeout(resolve, 50));
      (element as HTMLButtonElement).click();
      await new Promise((resolve) => setTimeout(resolve, 40));
      (element as HTMLButtonElement).click();
    });
    await expect(body).toBeHidden();
    await toggle.click();
    await settleMotion(card);
    await expect(body).toBeVisible();
    await expect(input).toHaveValue('法语');
    await expect(toggle).toBeFocused();
    const scrollPosition = await page
      .locator('.reader-viewport')
      .evaluate((element) => element.scrollTop);
    await input.fill('新的解答草稿');
    await settleMotion(card);
    await expect(card.locator('.feedback')).toBeEmpty();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('新的解答草稿');
    await expect(body).toBeVisible();
    expect(
      Math.abs(
        (await page.locator('.reader-viewport').evaluate((element) => element.scrollTop)) -
          scrollPosition,
      ),
    ).toBeLessThan(100);
    const frames = await page.locator('.page-frame').all();
    for (let index = 1; index < frames.length; index++) {
      const previous = (await frames[index - 1].boundingBox())!;
      const current = (await frames[index].boundingBox())!;
      expect(current.y).toBeGreaterThan(previous.y + previous.height);
    }
  });

  test(`fifth edition motion: the Sudoku board moves the answer line gradually at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('[data-puzzle-id="23"]');
    const board = card.locator('.number-lines');
    const input = card.locator('input');
    await input.fill('数独');

    const sampleAnswerOffset = (opening: boolean) =>
      card.evaluate(async (element, opening) => {
        const form = element.querySelector<HTMLFormElement>('.answer-form')!;
        const panel = element.querySelector('.question-board-reveal')!;
        const answerOffset = () =>
          form.getBoundingClientRect().top - element.getBoundingClientRect().top;
        const start = answerOffset();
        const transitions = await new Promise<Animation[]>((resolve) => {
          const observer = new MutationObserver(() => {
            observer.disconnect();
            resolve(panel.getAnimations());
          });
          observer.observe(panel, { attributeFilter: ['data-open'] });
          if (opening) form.requestSubmit();
          else element.querySelector<HTMLButtonElement>('.question-proof-toggle')!.click();
        });
        const transition = transitions.find(
          (animation) =>
            'transitionProperty' in animation &&
            animation.transitionProperty === 'grid-template-rows',
        );
        if (!transition) throw new Error('The Sudoku board did not start a height transition.');
        transition.pause();
        transition.currentTime = Number(transition.effect!.getTiming().duration) / 2;
        const middle = answerOffset();
        transition.finish();
        return { start, middle, end: answerOffset() };
      }, opening);

    const opening = await sampleAnswerOffset(true);
    expect(opening.middle).toBeGreaterThan(opening.start + 5);
    expect(opening.middle).toBeLessThan(opening.end - 5);
    await settleMotion(card);
    await expect(board.locator('div')).toHaveCount(9);
    const closing = await sampleAnswerOffset(false);
    expect(closing.middle).toBeLessThan(closing.start - 5);
    expect(closing.middle).toBeGreaterThan(closing.end + 5);
    await expect(board).toBeHidden();
  });
}

test('fifth edition motion: editing before the first opening frame clears stale feedback', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(path);
  const card = page.locator('[data-puzzle-id="1"]');
  const input = card.locator('input');
  const feedback = card.getByRole('status', { includeHidden: true });
  await input.fill('错误答案');
  await page.clock.pauseAt(new Date('2026-01-01T01:00:00Z'));
  await input.press('Enter');
  await expect(feedback).toContainText('解答错误，请重试');
  await expect(feedback).toHaveCSS('height', '0px');

  await input.fill('金蝉遭贬');
  await expect(feedback).toBeEmpty();
  await input.press('Enter');
  await page.clock.runFor(100);
  await expect(feedback).toContainText('解答正确');
  await expect(feedback.locator('.feedback-panel')).toHaveCSS('opacity', '1');
  await expect(page.locator('.header-progress')).toContainText('2 / 80');
});

test('fifth edition motion: feedback expires and repeated attempts restart its timer', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const card = page.locator('[data-puzzle-id="1"]');
  const input = card.locator('input');
  await input.focus();
  await page.clock.pauseAt(new Date('2026-01-01T01:00:00Z'));
  for (const [value, message] of [
    ['', '请输入解答'],
    ['错误答案', '解答错误，请重试'],
    ['金蝉遭贬', '解答正确'],
  ]) {
    await input.fill(value);
    await input.press('Enter');
    await page.clock.runFor(100);
    await expect(card.locator('.feedback-title')).toHaveText(message);
    await page.clock.runFor(1800);
    await expect(card.locator('.feedback-message')).toBeVisible();
    await page.clock.runFor(400);
    await expect(card.locator('.feedback')).toBeEmpty();
    await expect(input).toHaveValue(value);
  }
  await expect(card.locator('.question-text')).toHaveText('九九八十一难的第一难是什么？', {
    useInnerText: true,
  });
  await expect(card.locator('.submit')).toHaveText('核对');
  await input.press('Enter');
  await page.clock.runFor(1100);
  await input.press('Enter');
  await page.clock.runFor(1200);
  await expect(card.locator('.feedback-message')).toBeVisible();
  await page.clock.runFor(1200);
  await expect(card.locator('.feedback')).toBeEmpty();
  await expect(page.locator('.header-progress')).toContainText('2 / 80');
});

test('fifth edition motion: narrow tools and zoom animate without losing the page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '下一页' }).click();
  const pageNumber = page.getByRole('textbox', { name: '页码' });
  await expect(pageNumber).toHaveValue('2');
  const firstFrame = page.locator('.page-frame').first();
  const initialWidth = (await firstFrame.boundingBox())!.width;
  const widths = await page.locator('#reader-zoom').evaluate(
    (element) =>
      new Promise<number[]>((resolve) => {
        let start: number | undefined;
        const samples: number[] = [];
        (element as HTMLSelectElement).value = '150';
        element.dispatchEvent(new Event('change', { bubbles: true }));
        const sample = (now: number) => {
          start ??= now;
          samples.push(document.querySelector('.page-frame')!.getBoundingClientRect().width);
          if (now - start < 380) requestAnimationFrame(sample);
          else resolve(samples);
        };
        requestAnimationFrame(sample);
      }),
  );
  expect(
    widths.some((width) => width > initialWidth + 1 && width < initialWidth * 1.5 - 1),
  ).toBeTruthy();
  await expect(pageNumber).toHaveValue('2');
  await page.locator('#reader-zoom').selectOption('75');
  await page.locator('#reader-zoom').selectOption('125');
  await page.locator('#reader-zoom').selectOption('fit');
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth, 0);
  await expect(pageNumber).toHaveValue('2');

  await page.locator('#reader-zoom').evaluate(
    (select: HTMLSelectElement) =>
      new Promise<void>((resolve) => {
        const reader = select.closest('.document-reader')!;
        const next = reader.querySelector<HTMLButtonElement>('button[aria-label="下一页"]')!;
        const observer = new MutationObserver(() => {
          if (!reader.hasAttribute('data-zooming')) return;
          observer.disconnect();
          next.click();
          resolve();
        });
        observer.observe(reader, { attributeFilter: ['data-zooming'] });
        select.value = '150';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }),
  );
  await expect
    .poll(async () => (await firstFrame.boundingBox())!.width)
    .toBeCloseTo(initialWidth * 1.5, 0);
  await expect(pageNumber).toHaveValue('3');
});

test('fifth edition motion: restored text settles before the completion waiting interval', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(
    (ids) => {
      localStorage.setItem(
        'pqr:three-elimination:progress:v1',
        JSON.stringify({ version: 1, solved: ids }),
      );
    },
    puzzles.filter((puzzle) => puzzle.id !== 1).map((puzzle) => puzzle.id),
  );
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    document.addEventListener('transitionend', (event) => {
      if (
        event.propertyName === 'opacity' &&
        event.target instanceof Element &&
        event.target.matches('[data-puzzle-id="1"] .question-change')
      ) {
        document.documentElement.dataset.motionRestoredAt = String(performance.now());
      }
    });
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.completion-card')) return;
      document.documentElement.dataset.motionDialogAt = String(performance.now());
      observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  const card = page.locator('[data-puzzle-id="1"]');
  const input = card.locator('input');
  await input.fill('金蝉遭贬');
  await input.press('Enter');
  await expect(card.locator('.question-text')).toHaveText('九九八十一难的第一难是什么？', {
    useInnerText: true,
  });
  const timeline = page.locator('html');
  await expect(timeline).toHaveAttribute('data-motion-restored-at', /\d+/, { timeout: 15_000 });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const restoredAt = Number(await timeline.getAttribute('data-motion-restored-at'));
  const openedAt = Number(await timeline.getAttribute('data-motion-dialog-at'));
  expect(openedAt - restoredAt).toBeGreaterThanOrEqual(590);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(input).toBeFocused();
});
