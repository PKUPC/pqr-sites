import { expect, type Locator, type Page } from '@playwright/test';

export const radioUrl = '/fm-radio/';

export async function closeRules(page: Page) {
  await page
    .getByRole('dialog', { name: '玩法说明' })
    .getByRole('button', { name: '关闭' })
    .click();
}

export async function submit(input: Locator, answer: string) {
  await input.fill(answer);
  await input.press('Enter');
}

export function bounds(parent: Page | Locator, selector: string) {
  return parent
    .locator(selector)
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
}

export function stored(page: Page, key: string) {
  return page.evaluate((k) => localStorage.getItem(k), key);
}

export function radioEntries(page: Page) {
  return page.evaluate(() =>
    Object.entries(localStorage).filter(([key]) => key.startsWith('pqr:fm-radio:')),
  );
}

export function progress(page: Page, bank: '正篇' | 'DLC') {
  return page.getByRole('progressbar', { name: bank + '解题进度' });
}

export function expectSolved(page: Page, bank: '正篇' | 'DLC', count: number) {
  return expect(progress(page, bank)).toHaveJSProperty('value', count);
}

export const stationUrl = (id: number) => radioUrl + '#ch-' + id;
export const dialReading = (page: Page, id: number) =>
  stored(page, 'pqr:fm-radio:reception:v1:' + id);
export const answerInput = (page: Page, id: number) => page.locator('#answer-' + id);
export const namedButton = (page: Page, name: string) => page.getByRole('button', { name });

export async function seed(page: Page, entries: Record<string, string>) {
  await page.goto('/');
  await page.evaluate((data) => {
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, entries);
}
