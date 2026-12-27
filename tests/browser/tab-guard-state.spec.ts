import { expect, test, type Locator, type Page } from '@playwright/test';
import { answerInput, skipRules, stationUrl, submit } from './radio-helpers';

async function freeze(page: Page, content: Locator) {
  await page.evaluate(() => document.dispatchEvent(new Event('freeze')));
  await expect(content).toBeHidden();
}

async function resume(page: Page, content: Locator) {
  await page.evaluate(() => document.dispatchEvent(new Event('resume')));
  await expect(content).toBeVisible();
}

for (const [site, answer, feedback, idle, duration] of [
  ['unicode-plus-one', '错误答案', '错误！', '提交', 1000],
  ['protect-privacy', '错误答案', '错误！', '提交', 1000],
  ['protect-privacy', '宫崎骏', '答对了', '已解', 1800],
] as const) {
  test(`${site}: ${feedback} expires after resuming`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
    await page.goto(`/${site}/`);
    const card = page.locator('[data-puzzle-id="1"]');
    const button = card.locator('.submit');
    await expect(card).toBeVisible();
    await page.clock.pauseAt(new Date('2026-01-01T10:05:00'));
    await submit(card.locator('input'), answer);
    await expect(button).toHaveText(feedback);
    await page.clock.fastForward(250);
    await freeze(page, card);
    await page.clock.fastForward(250);
    await resume(page, card);
    await page.clock.fastForward(duration - 550);
    await expect(button).toHaveText(feedback);
    await page.clock.fastForward(100);
    await expect(button).toHaveText(idle);
    await expect(card.locator('input')).toHaveValue(answer);

    await submit(card.locator('input'), answer);
    await expect(button).toHaveText(feedback);
    await freeze(page, card);
    await page.clock.fastForward(duration + 100);
    await resume(page, card);
    await expect(button).toHaveText(idle);
  });
}

test('three-elimination keeps hidden multiples and the keyboard toggle', async ({ page }) => {
  await page.goto('/three-elimination/');
  const title = page.locator('.paper-title h1');
  const root = page.locator('html');
  const multiple = title.locator('[data-multiple]').first();
  await expect(title).toBeVisible();
  await page.keyboard.press('Alt+3');
  await expect(root).toHaveAttribute('data-hide-multiples', '');
  await expect(multiple).toHaveCSS('opacity', '0');
  await freeze(page, title);
  await expect
    .poll(() => root.evaluate((el) => getComputedStyle(el).getPropertyValue('--pqr-multiple-ink')))
    .toBe('100%');
  // Waiting for eventual opacity would miss a flash of the hidden digits.
  const firstFrame = page.waitForFunction(() => {
    const digit = document.querySelector('.paper-title h1 [data-multiple]');
    return digit?.getClientRects().length && getComputedStyle(digit).opacity;
  });
  await page.evaluate(() => document.dispatchEvent(new Event('resume')));
  expect(await (await firstFrame).jsonValue()).toBe('0');
  await expect(root).toHaveAttribute('data-hide-multiples', '');
  await page.keyboard.press('Alt+3');
  await expect(root).not.toHaveAttribute('data-hide-multiples');
});

test('fm-radio keeps the reading position in a long original question', async ({ page }) => {
  await skipRules({ page });
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(26));
  await submit(answerInput(page), '季姬击鸡记');
  const program = page.locator('.program');
  await expect(page.locator('.transmission')).toHaveAttribute('data-more', 'below');
  await program.press('End');
  await expect(page.locator('.transmission')).toHaveAttribute('data-more', 'above');
  const position = await program.evaluate((element) => element.scrollTop);
  expect(position).toBeGreaterThan(0);
  await freeze(page, program);
  await resume(page, program);
  await expect(program).toHaveJSProperty('scrollTop', position);
});

test('a paused radio follows a new station link once it reacquires the lock', async ({
  page,
  context,
}) => {
  await skipRules({ page });
  await page.goto(stationUrl(2));
  await answerInput(page).fill('原台草稿');
  await freeze(page, page.locator('.receiver'));
  const other = await context.newPage();
  await other.goto(stationUrl(2));
  await expect(answerInput(other)).toBeEditable();
  await resume(page, page.locator('.tab-guard'));
  await page.goto(stationUrl(19));
  await expect(page.locator('.tab-guard')).toBeVisible();
  await other.close();
  await expect(answerInput(page)).toHaveAccessibleName('正篇第 2 题答案');
  await expect(answerInput(page)).toHaveValue('');
  await page.goto(stationUrl(2));
  await expect(answerInput(page)).toHaveValue('原台草稿');
});

test('a resumed tab keeps its draft while waiting for an unchanged game', async ({
  page,
  context,
}) => {
  const path = '/missing-abbreviations/';
  await page.goto(path);
  const input = page.locator('#answer-88');
  await input.fill('未提交的草稿');
  await freeze(page, input);
  const other = await context.newPage();
  await other.goto(path);
  await expect(other.locator('#answer-88')).toBeEditable();
  await resume(page, page.getByRole('heading', { name: '本期已在其他标签页打开' }));
  await expect(input).toBeHidden();
  const retry = page.getByRole('button', { name: '重新尝试' });
  await expect(retry).toHaveCount(0);
  // A second freeze while queued must not replace the original quiz snapshot.
  await freeze(page, page.locator('.tab-guard'));
  await resume(page, page.locator('.tab-guard'));
  await expect(retry).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '返回首页' })).toBeFocused();
  await other.close();
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('未提交的草稿');
  await expect(input).toBeFocused();
});
