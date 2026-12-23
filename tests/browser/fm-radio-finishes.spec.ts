import { expect, test } from '@playwright/test';
import { radioUrl, closeRules, answerInput, namedButton } from './radio-helpers';

test('old design links keep their station and layout on the sunset dial', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto(radioUrl + '?compare&ui=matrix&skin=coast&display=digital&layout=bottom#ch-17');
  await closeRules(page);
  await expect(page).toHaveURL(radioUrl + '?layout=bottom#ch-17');
  await expect(page.getByRole('group', { name: '界面方案' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: '机身配色' })).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'sunset');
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
  await expect(page.locator('.step-count')).toHaveText('2/22');
});

test('narrow glass keeps all seven frequency bands readable', async ({ page }) => {
  await page.goto(radioUrl + '?layout=bottom&preview=screen&stage=open&skin=coast#ch-26');
  await expect(page).toHaveURL(radioUrl + '?layout=bottom&preview=screen&stage=open#ch-26');
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'sunset');
  await expect(page.getByRole('group', { name: '机身配色' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: '预览画面' })).toHaveCount(0);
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

test('the next cell reveals one group and the tuner can rewind without losing the high mark', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(radioUrl + '?ui=table&skin=night#ch-14');
  await closeRules(page);
  await expect(page).toHaveURL('/fm-radio/#ch-14');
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
