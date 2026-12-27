import { expect, type Locator, type Page } from '@playwright/test';
import puzzles from '../../src/sites/fm-radio/puzzles.json' with { type: 'json' };

export const radioUrl = '/fm-radio/';
export const rulesSeen = 'pqr:fm-radio:rules-seen:v1';

export function byId(id: number) {
  return puzzles.find((puzzle) => puzzle.id === id)!;
}

// These gameplay tests start after onboarding. Keep preview storage empty.
export async function skipRules({ page }: { page: Page }) {
  await page.addInitScript((key) => {
    if (
      location.pathname === '/fm-radio/' &&
      !new URLSearchParams(location.search).has('preview') &&
      !localStorage.getItem(key)
    ) {
      localStorage.setItem(key, '1');
    }
  }, rulesSeen);
}

export async function closeRules(page: Page) {
  const rules = page.getByRole('dialog', { name: '玩法说明' });
  await rules.getByRole('button', { name: '关闭' }).click();
  await expect(rules).toHaveCount(0);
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
export const answerInput = (page: Page) => page.getByRole('textbox', { name: /题答案$/ });
export const authorFilter = (page: Page) => page.getByRole('combobox', { name: '按作者选台' });
export const namedButton = (page: Page, name: string) => page.getByRole('button', { name });

export async function seed(page: Page, entries: Record<string, string>) {
  await page.goto('/');
  await page.evaluate((data) => {
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, entries);
}

// Use the same clock for normal, retry and final-answer transmissions.
export async function openWithClock(page: Page, id: number) {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
  await page.goto(id === 2 ? radioUrl : stationUrl(id));
  const input = answerInput(page);
  await expect(input).toBeVisible();
  await page.clock.pauseAt(new Date('2026-01-01T10:05:00'));
  return input;
}

export async function checkTransmission(page: Page, send = 320, check = 170) {
  const receiver = page.locator('.receiver');
  for (const [phase, ms] of [
    ['tx', send],
    ['checking', check],
    ['rx', send],
  ] as const) {
    await expect(receiver).toHaveAttribute('data-phase', phase);
    await page.clock.fastForward(ms);
  }
}
