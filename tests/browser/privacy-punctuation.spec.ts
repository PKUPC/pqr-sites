import { expect, test } from '@playwright/test';

test('punctuation stays with adjacent text at responsive line boundaries', async ({ page }) => {
  await page.goto('/protect-privacy/?preview=completion');
  await page.getByRole('button', { name: '关闭文件' }).click();
  for (const width of [320, 340, 360, 375, 390, 414, 480, 600, 768, 850, 851, 1024, 1100, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const violations = await page.locator('.question-text').evaluateAll((layers) => {
      const failures = [];
      const prohibitedStart = new Set(
        Array.from(
          '，、。．,.;；:：!?！？)）]］}｝》〉」』】〕〗〙〛”’»›%％‰‱·・‧…‥—–‐‑‒―-／/\\〜～~',
        ),
      );
      const prohibitedEnd = new Set(Array.from('（(［[｛{《〈「『【〔〖〘〚“‘«‹'));
      for (const layer of layers) {
        const root = layer.getBoundingClientRect();
        const rows = new Map<number, string[]>();
        for (const cell of layer.querySelectorAll('[data-slot]')) {
          const value =
            cell.querySelector('.question-letter-value')?.textContent ?? cell.textContent ?? '';
          if (!value.trim()) continue;
          const rect = cell.getBoundingClientRect();
          const row = Math.round((rect.y + rect.height / 2 - root.y) * 2) / 2;
          const values = rows.get(row) ?? [];
          values.push(value);
          rows.set(row, values);
        }
        for (const [row, values] of rows) {
          if (
            prohibitedStart.has(values[0]) ||
            prohibitedEnd.has(values[values.length - 1]) ||
            values.every((value) => /^\p{P}+$/u.test(value))
          ) {
            failures.push({
              id: layer.closest('.card')?.getAttribute('data-puzzle-id'),
              layer: layer.className,
              row,
              text: values.join(''),
            });
          }
        }
      }
      return failures;
    });
    expect(violations, `punctuation at ${width}px`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
