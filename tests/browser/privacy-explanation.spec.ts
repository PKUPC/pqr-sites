import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import puzzles from '../../src/sites/protect-privacy/puzzles.json' with { type: 'json' };

test('explanation dismissal restores internal focus and respects outside input', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/protect-privacy/');
  const puzzle = puzzles.find((entry) => entry.id === 6)!;
  await page.locator('#answer-6').fill([puzzle.answers].flat()[0]);
  await page.locator('#answer-6').press('Enter');
  const trigger = page.getByRole('button', { name: '第 6 题解析', exact: true });
  const popup = page.getByRole('dialog', { name: '第 6 题解析', exact: true });
  const close = popup.getByRole('button', { name: '关闭解析', exact: true });

  for (const method of ['escape', 'close-click', 'close-enter']) {
    await trigger.press('Enter');
    await expect(popup).toBeVisible();
    await expect(trigger).toBeFocused();
    await close.focus();
    await expect(close).toBeFocused();
    if (method === 'escape') await page.keyboard.press('Escape');
    else if (method === 'close-enter') await page.keyboard.press('Enter');
    else await close.click();
    await expect(popup).toBeHidden();
    await expect(trigger).toBeFocused();
  }

  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await close.focus();
  const input = page.locator('#answer-11');
  await input.click();
  await expect(popup).toBeHidden();
  await expect(input).toBeFocused();
  await page.keyboard.type('继续输入');
  await expect(input).toHaveValue('继续输入');
});

test('explanations unlock after solving and open independently as bubbles', async ({ page }) => {
  await page.goto('/protect-privacy/');
  await expect(page.locator('.explanation-trigger')).toHaveCount(0);
  const first = page.locator('[data-puzzle-id="6"]');
  await first.locator('input').fill('错误答案');
  await first.locator('input').press('Enter');
  await expect(first.locator('.explanation-trigger')).toHaveCount(0);

  for (const id of [6, 11, 16, 19, 23]) {
    const puzzle = puzzles.find((entry) => entry.id === id)!;
    const card = page.locator(`[data-puzzle-id="${id}"]`);
    await card.locator('input').fill([puzzle.answers].flat()[0]);
    await card.locator('input').press('Enter');
    await expect(card.locator('.explanation-trigger')).toBeVisible();
  }
  await expect(page.locator('.explanation-popup')).toHaveCount(0);
  const trigger = first.locator('.explanation-trigger');
  await trigger.click();
  const popup = page.getByRole('dialog', { name: '第 6 题解析', exact: true });
  await expect(popup).toContainText('韦伯和特斯拉');
  await expect(first.locator('.question-toggle')).toHaveAttribute('aria-pressed', 'true');
  await popup.locator('.explanation-text').click();
  await expect(first.locator('.question-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '关闭解析' }).click();
  await expect(popup).not.toBeVisible();
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await trigger.press('Escape');
  await expect(popup).not.toBeVisible();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.getByRole('button', { name: '第 11 题解析', exact: true }).click();
  await expect(popup).not.toBeVisible();
  await expect(page.locator('.explanation-popup')).toHaveCount(1);
  await page.locator('#answer-11').click();
  await expect(page.locator('.explanation-popup')).toHaveCount(0);
  await expect(page.locator('#question-11 .question-toggle')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(page.locator('.explanation-trigger')).toHaveCount(5);
  await trigger.click();
  await expect(popup).toContainText('韦伯和特斯拉');
  await expect(popup).toHaveCSS('opacity', '1');
  const accessibility = await new AxeBuilder({ page })
    .include('.explanation-popup')
    .exclude('[data-base-ui-focus-guard]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test('regular grid keeps cards and answer rows aligned while explanations float', async ({
  page,
}, testInfo) => {
  await page.goto('/protect-privacy/?preview=completion');
  await page.getByRole('button', { name: '关闭文件' }).click();
  const peer = page.locator('[data-puzzle-id="15"]');
  const card = page.locator('[data-puzzle-id="16"]');
  const trigger = card.locator('.explanation-trigger');
  const popup = page.getByRole('dialog', { name: '第 16 题解析', exact: true });
  await expect(peer.locator('.explanation-trigger')).toHaveCount(0);

  const checkRows = async () => {
    const rows = await page.locator('.grid').evaluateAll((grids) =>
      grids.flatMap((grid) => {
        const groups = new Map<number, { top: number; bottom: number; answer: number }[]>();
        for (const card of grid.querySelectorAll<HTMLElement>('.card:not([hidden])')) {
          const rect = card.getBoundingClientRect();
          if (!rect.width) continue;
          const row = Math.round(rect.y);
          const group = groups.get(row) ?? [];
          group.push({
            top: rect.y,
            bottom: rect.bottom,
            answer: card.querySelector('form')!.getBoundingClientRect().y,
          });
          groups.set(row, group);
        }
        return [...groups.values()];
      }),
    );
    for (const row of rows) {
      for (const item of row.slice(1)) {
        expect(item.top).toBeCloseTo(row[0].top, 1);
        expect(item.bottom).toBeCloseTo(row[0].bottom, 1);
        expect(item.answer).toBeCloseTo(row[0].answer, 1);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  };

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await checkRows();
    await card.scrollIntoViewIfNeeded();
    const before = (await card.boundingBox())!;
    await trigger.click();
    await expect(popup).toContainText('NATO字母表');
    await expect(popup).toHaveCSS('opacity', '1');
    expect((await card.boundingBox())!.height).toBeCloseTo(before.height, 1);
    await checkRows();
    const bubble = (await popup.boundingBox())!;
    expect(bubble.x).toBeGreaterThanOrEqual(0);
    expect(bubble.x + bubble.width).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: `.agents/local/privacy-bubble-${testInfo.project.name}-${width}.png`,
    });
    await page.getByRole('button', { name: '关闭解析' }).click();
    await card.locator('.card-number').click();
    await expect(card.locator('.question-toggle')).toHaveAttribute('aria-pressed', 'false');
    await checkRows();
    await card.locator('.card-number').click();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('#author-filter').selectOption('ClashのRPC');
  await page.locator('#puzzle-sort').selectOption('hard');
  await checkRows();
  await page.locator('#author-filter').selectOption('');
  await page.locator('#puzzle-sort').selectOption('original');
  await checkRows();
  await expect(page.locator('[data-puzzle-id="14"]')).toHaveClass(/card-wide/);
  await expect(page.locator('[data-puzzle-id="17"]')).toHaveClass(/card-wide/);
});

test('explanation bubbles support touch and dismiss without toggling the card', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/protect-privacy/?preview=completion');
    await page.getByRole('button', { name: '关闭文件' }).tap();
    const trigger = page.getByRole('button', { name: '第 16 题解析', exact: true });
    const popup = page.getByRole('dialog', { name: '第 16 题解析', exact: true });
    const question = page.locator('#question-16 .question-toggle');
    await trigger.tap();
    await expect(popup).toBeVisible();
    await expect(question).toHaveAttribute('aria-pressed', 'true');
    await trigger.tap();
    await expect(popup).not.toBeVisible();
    await trigger.tap();
    await page.getByRole('button', { name: '关闭解析' }).tap();
    await expect(popup).not.toBeVisible();
    await expect(question).toHaveAttribute('aria-pressed', 'true');
    await trigger.tap();
    await page.locator('[data-puzzle-id="16"] .card-number').tap();
    await expect(popup).not.toBeVisible();
    await expect(question).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('progress')).toHaveJSProperty('value', 34);
  } finally {
    await context.close();
  }
});
