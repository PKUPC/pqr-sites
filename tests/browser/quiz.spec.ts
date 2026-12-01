import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import unicode from '../../src/sites/unicode-plus-one/puzzles.json' with { type: 'json' };

test('home exposes real document routes and metadata without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const [slug, title] of [
    ['', 'PQR'],
    ['missing-abbreviations/', '缩略'],
    ['unicode-plus-one/', 'unicode+1'],
    ['protect-privacy/', '保护隐私'],
  ]) {
    await page.goto('/' + slug);
    await expect(page).toHaveTitle(new RegExp(title.replace('+', '\\+')));
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      `https://pqr.pkupuzzle.art/${slug}`,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /https:\/\/pqr.pkupuzzle.art\/.+og-image.png/,
    );
    await expect(page.locator('noscript')).toBeVisible();
  }
  await context.close();
});

test('abbreviations: wrong answer, both alternatives, persistence, filter and sort', async ({
  page,
}) => {
  await page.goto('/missing-abbreviations/');
  await expect(page.locator('.card')).toHaveCount(91);
  const card = page.locator('[data-puzzle-id="88"]');
  await card.locator('input').fill('错误答案');
  await card.locator('form').evaluate((form) => (form as HTMLFormElement).requestSubmit());
  await expect(card.locator('.feedback')).toHaveText('答案不正确，请再试一次。');
  await expect(card.locator('input')).toHaveAttribute('aria-invalid', 'true');
  for (const answer of ['附中', '附小']) {
    await card.locator('input').fill(answer);
    await card.locator('input').press('Enter');
    await expect(card).toHaveClass(/solved/);
    await expect(card.locator('input')).toHaveValue(answer);
  }
  await page.reload();
  await expect(page.locator('[data-puzzle-id="88"]')).toHaveClass(/solved/);
  await expect(card.locator('input')).toHaveValue('附小');
  await expect(page.locator('progress')).toHaveJSProperty('value', 1);
  await page.locator('#author-filter').selectOption('小吉');
  await expect(page.locator('.card:visible')).toHaveCount(2);
  await page.locator('#puzzle-sort').selectOption('hard');
  await expect(page.locator('.card:visible').first()).toHaveAttribute('data-puzzle-id', '38');
});

test('abbreviations: the added hint and optional periods work through the answer form', async ({
  page,
}, testInfo) => {
  await page.goto('/missing-abbreviations/');
  const hintCard = page.locator('[data-puzzle-id="91"]');
  await hintCard.getByRole('button', { name: '第 73 题的提示', exact: true }).press('Enter');
  await expect(hintCard.locator('.float-note')).toBeVisible();
  await expect(hintCard.locator('.float-note')).toHaveText('○化和○游');
  await page.screenshot({ path: `.agents/local/abbreviation-hint-${testInfo.project.name}.png` });
  await page.keyboard.press('Escape');
  for (const [id, guesses] of [
    [86, ['ie', 'i.e', 'i.e.', 'ｉ．ｅ．']],
    [87, ['etc', 'etc.', 'ETC。']],
    [90, ['sg', 'sg.', 's.g.']],
  ] as const) {
    const card = page.locator(`[data-puzzle-id="${id}"]`);
    for (const guess of guesses) {
      await card.locator('input').fill(guess);
      await card.locator('input').press('Enter');
      await expect(card.locator('.feedback')).toHaveAttribute('data-state', 'solved');
      await expect(card.locator('input')).toHaveAttribute('aria-invalid', 'false');
    }
  }
  await expect(page.locator('progress')).toHaveJSProperty('value', 3);
  await page.locator('#answer-86').fill('i,e');
  await page.locator('#answer-86').press('Enter');
  await expect(page.locator('#feedback-86')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('progress')).toHaveJSProperty('value', 3);
  await page.reload();
  await expect(page.locator('progress')).toHaveJSProperty('value', 3);
  await expect(page.locator('#answer-86')).toHaveValue('ｉ．ｅ．');
  for (const id of [86, 87, 90]) {
    await expect(page.locator(`[data-puzzle-id="${id}"] .feedback`)).toHaveAttribute(
      'data-state',
      'solved',
    );
  }
});

test('unicode: new authors, difficulties, readonly submitted answer and persistent original toggle', async ({
  page,
}) => {
  await page.goto('/unicode-plus-one/');
  await expect(page.locator('#puzzles .card')).toHaveCount(20);
  await expect(page.getByRole('region', { name: 'DLC' }).locator('.card')).toHaveCount(9);
  await expect(page.locator('#author-filter option')).toHaveCount(7);
  const card = page.locator('[data-puzzle-id="1"]');
  await expect(card.getByRole('img', { name: '难度 2/5' })).toBeVisible();
  await card.locator('input').fill('数九歌');
  await card.locator('input').press('Enter');
  await expect(card.locator('input')).toHaveAttribute('readonly', '');
  await expect(card.locator('input')).toHaveValue('数九歌');
  await expect(card.locator('input')).toHaveAttribute('placeholder', '九九歌');
  await expect(card.locator('.submit')).toBeDisabled();
  const toggle = card.locator('.question-toggle');
  await toggle.focus();
  await toggle.press('Enter');
  await expect(toggle).toHaveClass(/show-original/);
  await toggle.press('Space');
  await expect(toggle).not.toHaveClass(/show-original/);
  await page.reload();
  await expect(card.locator('input')).toHaveValue('数九歌');
  await expect(card.locator('.submit')).toBeDisabled();
  await expect(page.locator('progress')).toHaveJSProperty('value', 1);
  await page.locator('#author-filter').selectOption('CALS');
  await expect(page.locator('.card:visible')).toHaveCount(2);
  await expect(page.locator('.dlc-section')).toBeHidden();
});

test('unicode: DLC markers and H2 suit decode on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/unicode-plus-one/');
  await expect(page.getByText('proton, CALS, Winfrid', { exact: true })).toBeVisible();
  await page.locator('#author-filter').selectOption('ClashのRPC');

  const dlc = page.getByRole('region', { name: 'DLC' });
  await expect(dlc.locator('.card:visible')).toHaveCount(5);
  await expect(dlc.locator('.tag-description')).toHaveCount(2);
  await expect(dlc.getByRole('button', { name: /^[XH]2$/ })).toHaveCount(0);
  const x2 = dlc.locator('[data-puzzle-id="28"]');
  const h2 = dlc.locator('[data-puzzle-id="29"]');
  for (const [card, number, marker, initial] of [
    [x2, 28, 'X2', 'X'],
    [h2, 29, 'H2', 'H'],
  ] as const) {
    const answer = card.locator('.answer-field');
    await expect(answer.locator('label')).toHaveText(`第 ${number} 题 · 答案为【${marker}】`);
    const description = answer.locator('.tag-description');
    await expect(description).toHaveText(`${initial} 表示答案拼音的首字母，2 表示答案的字数。`);
    await expect(description).toBeVisible();
  }
  await expect(h2.locator('.question-encoded')).toContainText('🍏。🩹。♧。📖。🆒');
  await h2.locator('input').fill('红色');
  await h2.locator('input').press('Enter');
  const toggle = h2.locator('.question-toggle');
  await toggle.press('Enter');
  await expect(toggle).toHaveAccessibleName('🍎、🩸、♦、📕、🆑：这几个Emoji的共同点是什么？');
});

for (const slug of ['missing-abbreviations', 'unicode-plus-one']) {
  test(`${slug}: hints stay open under pointer, dismiss with global Escape and keyboard`, async ({
    page,
  }) => {
    await page.goto(`/${slug}/`);
    const card = page.locator('.card').first();
    const button = card.locator('.hint-toggle').first();
    const note = card.locator('.float-note').last();
    await button.hover();
    await expect(note).toBeVisible();
    const buttonBox = (await button.boundingBox())!;
    const noteBox = (await note.boundingBox())!;
    await page.mouse.move(
      buttonBox.x + buttonBox.width / 2,
      noteBox.y + Math.min(noteBox.height / 2, 10),
      { steps: 6 },
    );
    await expect(note).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(note).toBeHidden();
    await button.focus();
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await button.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test(`${slug}: only one note opens and touch controls toggle and dismiss it`, async ({
    page,
    browser,
  }) => {
    await page.goto(`/${slug}/`);
    const triggers = page.locator('.hint-toggle');
    await triggers.nth(0).focus();
    await triggers.nth(0).press('Enter');
    await expect(triggers.nth(0)).toHaveAttribute('aria-expanded', 'true');
    await triggers.nth(1).focus();
    await triggers.nth(1).press('Enter');
    await expect(triggers.nth(0)).toHaveAttribute('aria-expanded', 'false');
    await expect(triggers.nth(1)).toHaveAttribute('aria-expanded', 'true');
    const accessibility = await new AxeBuilder({ page })
      .exclude('[data-base-ui-focus-guard]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await page.locator('h1').click();
    await expect(page.locator('.float-trigger[aria-expanded="true"]')).toHaveCount(0);

    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    try {
      const touchPage = await context.newPage();
      await touchPage.goto(`/${slug}/`);
      const trigger = touchPage.locator('.hint-toggle').first();
      await trigger.tap();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(touchPage.locator('.float-note:visible')).toHaveCount(1);
      await trigger.tap();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await trigger.tap();
      await touchPage.locator('h1').tap();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    } finally {
      await context.close();
    }
  });

  test(`${slug}: completion preview traps focus, restores it and never saves synthetic progress`, async ({
    page,
  }) => {
    await page.goto(`/${slug}/?preview=completion`);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.evaluate((element) =>
      element.getAnimations().forEach((animation) => animation.finish()),
    );
    // Base UI intentionally exposes redirecting focus guards to VoiceOver.
    // Keep keyboard assertions below; exclude only library sentinels from axe.
    // https://github.com/mui/base-ui/issues/5237#issuecomment-4978602561
    const accessibility = await new AxeBuilder({ page })
      .exclude('[data-base-ui-focus-guard]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await page.getByRole('button', { name: '继续浏览' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: '继续浏览' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('#answer-1')).toBeFocused();
    expect(
      await page.evaluate((id) => localStorage.getItem(`pqr:${id}:completion-seen:v1`), slug),
    ).toBeNull();
    if (slug === 'missing-abbreviations') {
      await page.locator('#answer-1').fill('奥运会');
      await page.locator('#answer-1').press('Enter');
    }
    await page.goto(`/${slug}/`);
    await expect(page.locator('progress')).toHaveJSProperty('value', 0);
  });

  test(`${slug}: 320px narrow and short screens remain usable`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto(`/${slug}/`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results/${slug}-narrow.png` });
    await page.setViewportSize({ width: 320, height: 240 });
    await page.goto(`/${slug}/?preview=completion`);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: '继续浏览' }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
}

test('complete the unicode main and DLC questions and restore final focus and progress', async ({
  page,
}) => {
  await page.goto('/unicode-plus-one/');
  for (const puzzle of unicode) {
    const input = page.locator(`#answer-${puzzle.id}`);
    await input.fill([puzzle.answers].flat()[0]);
    await input.press('Enter');
  }
  await expect(page.locator('progress')).toHaveJSProperty('value', unicode.length);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator(`#answer-${unicode.at(-1)!.id}`)).toBeFocused();
  await page.reload();
  await expect(page.locator('progress')).toHaveJSProperty('value', unicode.length);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const replay = page.getByRole('button', { name: '查看通关界面' });
  await replay.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(replay).toBeFocused();
});

test('storage failure and absent runtime Segmenter do not prevent play', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Intl, 'Segmenter', { value: undefined });
    Storage.prototype.setItem = () => {
      throw new DOMException('Storage blocked', 'SecurityError');
    };
  });
  await page.goto('/unicode-plus-one/');
  await page.locator('#answer-1').fill('九九歌');
  await page.locator('#answer-1').press('Enter');
  await expect(page.locator('.storage-warning')).toContainText('无法保存进度');
  await expect(page.locator('progress')).toHaveJSProperty('value', 1);
});

for (const slug of ['', 'missing-abbreviations/', 'unicode-plus-one/']) {
  test(`${slug || 'home'}: automated WCAG A/AA checks`, async ({ page }) => {
    await page.goto('/' + slug);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
    if (slug) {
      const first = page.locator('.card').first();
      await first.locator('input').fill('错误答案');
      await first.locator('input').press('Enter');
      // Inspect the flash at its strongest tint instead of racing its duration.
      await first.evaluate((card) =>
        card.getAnimations().forEach((animation) => {
          animation.pause();
          animation.currentTime = 0;
        }),
      );
      await expect(first.locator('.feedback')).toBeVisible();
      await expect(first.locator('.feedback')).toContainText('答案不正确');
      const errorResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(errorResults.violations).toEqual([]);
    }
  });
}

test('local static routes serve real assets and return 404 for missing files', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  for (const slug of ['', 'missing-abbreviations/', 'unicode-plus-one/']) {
    await page.goto('/' + slug);
    if (slug) await expect(page.locator('.card').first()).toBeVisible();
    else await expect(page.getByRole('link', { name: /第 2 期/ })).toBeVisible();
  }
  expect(errors).toEqual([]);
  for (const slug of ['missing-abbreviations', 'unicode-plus-one']) {
    const response = await request.get(`/${slug}/index.html`);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain(
      `rel="canonical" href="https://pqr.pkupuzzle.art/${slug}/"`,
    );
  }
  for (const path of [
    '/missing-abbreviations/missing.js',
    '/unicode-plus-one/missing.png',
    '/unknown-page/',
    '/sites/missing-abbreviations/index.html',
    '/sites/unicode-plus-one/index.html',
    '/src/home/index.html',
    '/src/sites/missing-abbreviations/index.html',
    '/src/sites/unicode-plus-one/index.html',
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test('Base UI dialog works without native dialog methods', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { value: undefined });
  });
  await page.goto('/unicode-plus-one/?preview=completion');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: '继续浏览' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.locator('#answer-1')).toBeFocused();
});
