import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  answerInput,
  expectSolved,
  radioEntries,
  radioUrl,
  skipRules,
  stationUrl,
  submit,
} from './radio-helpers';

const blocked = (page: Page) => page.getByRole('heading', { name: '本期已在其他标签页打开' });
const quiz = (page: Page) => page.locator('input[id^="answer-"]').first();

for (const id of [
  'missing-abbreviations',
  'unicode-plus-one',
  'protect-privacy',
  'three-elimination',
]) {
  test(`${id}: only real completion previews bypass an active game`, async ({ page, context }) => {
    const path = `/${id}/`;
    await page.goto(path);
    await expect(quiz(page)).toBeAttached();
    const other = await context.newPage();
    await other.goto(path + '?preview=unknown');
    await expect(blocked(other)).toBeVisible();
    await expect(other.locator('input')).toHaveCount(0);
    await other.goto(path + '?preview=completion');
    await expect(other.getByRole('dialog')).toBeVisible();
    await expect(quiz(page)).toBeEditable();
  });
}

test('waiting radio mounts only after close and reads the latest answers and draft', async ({
  page,
  context,
}) => {
  await skipRules({ page });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(stationUrl(2));
  await expect(answerInput(page)).toBeEditable();
  const second = await context.newPage();
  await second.goto(stationUrl(19));
  await expect(blocked(second)).toBeVisible();
  await expect(second.locator('.receiver, [role="dialog"]')).toHaveCount(0);
  await submit(answerInput(page), '爷爷');
  await expectSolved(page, '正篇', 1);
  await page.getByRole('button', { name: '正篇第 02 题' }).click();
  await expect(page).toHaveURL(/#ch-19$/);
  await answerInput(page).fill('尚未提交');
  await page.locator('#tuner').press('ArrowRight');
  const save = await radioEntries(page);
  await expect(blocked(second)).toBeVisible();
  await page.close();
  await expectSolved(second, '正篇', 1);
  await expect(answerInput(second)).toHaveValue('尚未提交');
  await expect(second.locator('.step-count')).toContainText('1/');
  expect(Object.fromEntries(await radioEntries(second))).toEqual(Object.fromEntries(save));
});

test('opening together allows one owner, and unrelated pages remain available', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const path = '/missing-abbreviations/';
  await Promise.all([page.goto(path), other.goto(path)]);
  for (const tab of [page, other]) await expect(quiz(tab).or(blocked(tab))).toBeVisible();
  const [owner, waiting] = (await blocked(page).isVisible()) ? [other, page] : [page, other];
  await expect(quiz(owner)).toBeEditable();
  await expect(blocked(waiting)).toBeVisible();
  const outside = await context.newPage();
  await outside.goto('/unicode-plus-one/');
  await expect(quiz(outside)).toBeEditable();
  await outside.goto('/');
  await expect(outside.getByRole('heading', { name: '线上存档' })).toBeVisible();
  await submit(owner.locator('#answer-88'), '附小');
  await owner.goto('/');
  await expect(waiting.locator('#answer-88')).toHaveValue('附小');
  await owner.goBack();
  await expect(blocked(owner)).toBeVisible();
  await waiting.close();
  await expect(owner.locator('#answer-88')).toHaveValue('附小');
});

test('radio previews do not compete for the lock or write to the save', async ({
  page,
  context,
}) => {
  await skipRules({ page });
  await page.goto(radioUrl);
  await expect(answerInput(page)).toBeEditable();
  const save = await radioEntries(page);
  const preview = await context.newPage();
  await preview.emulateMedia({ reducedMotion: 'reduce' });
  for (const mode of ['screen', 'letter', 'unknown']) {
    await preview.goto(radioUrl + '?preview=' + mode + '#ch-2');
    await expect(preview.locator('.preview-note')).toContainText('不写入进度');
    if (mode !== 'letter') {
      await submit(answerInput(preview), '爷爷');
      await expectSolved(preview, '正篇', 1);
    }
  }
  expect(await radioEntries(page)).toEqual(save);
  await expectSolved(page, '正篇', 0);
});

function pageTransition(page: Page, event: 'pagehide' | 'pageshow') {
  return page.evaluate((type) => {
    window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
  }, event);
}

for (const wait of [false, true]) {
  const scenario = wait ? 'after waiting for another tab' : 'on a solo return';
  test(`a cached quiz restores the draft, focus and scroll position ${scenario}`, async ({
    page,
    context,
  }) => {
    const path = '/missing-abbreviations/';
    await page.goto(path);
    const input = page.locator('#answer-91');
    await input.fill('未提交的草稿');
    const scroll = await input.evaluate((field) => {
      field.scrollIntoView({ block: 'center' });
      return window.scrollY;
    });
    expect(scroll).toBeGreaterThan(0);
    await expect(input).toBeFocused();
    await pageTransition(page, 'pagehide');
    await expect(input).toBeHidden();
    if (wait) {
      const other = await context.newPage();
      await other.goto(path);
      await expect(quiz(other)).toBeEditable();
      await pageTransition(page, 'pageshow');
      await expect(blocked(page)).toBeVisible();
      await expect(input).toBeHidden();
      await other.close();
    } else {
      await pageTransition(page, 'pageshow');
    }
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('未提交的草稿');
    await expect(input).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
  });
}

test('a frozen quiz preserves solo input but reloads progress saved while waiting', async ({
  page,
  context,
}) => {
  const path = '/missing-abbreviations/';
  await page.goto(path);
  const input = page.locator('#answer-88');
  await input.fill('草稿');
  await page.evaluate(() => document.dispatchEvent(new Event('freeze')));
  await expect(input).toBeHidden();
  await page.evaluate(() => document.dispatchEvent(new Event('resume')));
  await expect(input).toHaveValue('草稿');
  await expect(input).toBeVisible();
  await pageTransition(page, 'pagehide');
  const next = await context.newPage();
  await next.goto(path);
  await expect(quiz(next)).toBeEditable();
  await pageTransition(page, 'pageshow');
  await expect(blocked(page)).toBeVisible();
  await expect(input).toBeHidden();
  await submit(next.locator('#answer-88'), '附小');
  await expect(next.locator('progress')).toHaveJSProperty('value', 1);
  await next.close();
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('附小');
  await expect(page.locator('progress')).toHaveJSProperty('value', 1);
});

test('the waiting page has no retry and cancels its place on keyboard exit', async ({
  page,
  context,
}) => {
  await skipRules({ page });
  await page.goto(radioUrl);
  await expect(answerInput(page)).toBeEditable();
  const waiting = await context.newPage();
  await waiting.setViewportSize({ width: 320, height: 568 });
  await waiting.goto(radioUrl);
  await expect(blocked(waiting)).toBeVisible();
  await expect(waiting.getByRole('button', { name: '重新尝试' })).toHaveCount(0);
  const home = waiting.getByRole('link', { name: '返回首页' });
  await expect(home).toBeInViewport({ ratio: 1 });
  const result = await new AxeBuilder({ page: waiting }).analyze();
  expect(result.violations).toEqual([]);
  await waiting.setViewportSize({ width: 568, height: 320 });
  await expect(home).toBeInViewport({ ratio: 1 });
  await waiting.keyboard.press('Tab');
  await expect(home).toBeFocused();
  await waiting.keyboard.press('Enter');
  await expect(waiting).toHaveURL('/');
  const next = await context.newPage();
  await next.goto(radioUrl);
  await expect(blocked(next)).toBeVisible();
  await page.close();
  await expect(answerInput(next)).toBeEditable();
});

function denyLockRequests(page: Page) {
  return page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', {
      value: { request: () => Promise.reject(new DOMException('Denied', 'SecurityError')) },
    });
  });
}

test('a lock error allows keyboard retry without marking rules as seen before success', async ({
  page,
}) => {
  const denial = await denyLockRequests(page);
  await page.goto(radioUrl);
  await expect(page.getByRole('heading', { name: '暂时无法打开本期' })).toBeVisible();
  await expect(page.locator('input')).toHaveCount(0);
  expect(await radioEntries(page)).toEqual([]);
  const retry = page.getByRole('button', { name: '重新尝试' });
  await page.keyboard.press('Tab');
  await expect(retry).toBeFocused();
  await denial.dispose();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: '玩法说明' })).toBeVisible();
});

test('retrying a lock error joins the queue if another tab is playing', async ({
  page,
  context,
}) => {
  const path = '/missing-abbreviations/';
  const owner = await context.newPage();
  await owner.goto(path);
  await expect(quiz(owner)).toBeEditable();
  const denial = await denyLockRequests(page);
  await page.goto(path);
  await expect(page.getByRole('heading', { name: '暂时无法打开本期' })).toBeVisible();
  const retry = page.getByRole('button', { name: '重新尝试' });
  await expect(retry).toBeVisible();
  await denial.dispose();
  await retry.click();
  await expect(blocked(page)).toBeVisible();
  await expect(retry).toHaveCount(0);
  await expect(quiz(page)).toHaveCount(0);
  await owner.close();
  await expect(quiz(page)).toBeEditable();
});
