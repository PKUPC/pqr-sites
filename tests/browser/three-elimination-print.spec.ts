import { expect, test } from '@playwright/test';
import puzzles from '../../src/sites/three-elimination/puzzles.json' with { type: 'json' };

for (const width of [1280, 390]) {
  for (const solved of [false, true]) {
    test(`fifth edition print: A4 pages and reading state at ${width}px, proofs ${solved}`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'PDF export is provided by Chromium.');
      await page.setViewportSize({ width, height: 900 });
      if (solved) {
        await page.addInitScript(
          (ids) => {
            localStorage.setItem(
              'pqr:three-elimination:progress:v1',
              JSON.stringify({ version: 1, solved: ids }),
            );
            localStorage.setItem('pqr:three-elimination:completion-seen:v1', '1');
          },
          puzzles.map((puzzle) => puzzle.id),
        );
      }
      await page.goto('/three-elimination/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.problem .question-text')).toHaveText(
        puzzles.map((puzzle) => (solved ? puzzle.originalQuestion : puzzle.question)),
        { useInnerText: true },
      );
      expect(
        await page
          .locator('.problem:has(.proof)')
          .evaluateAll((cards) => cards.map((card) => Number(card.getAttribute('data-puzzle-id')))),
      ).toEqual(solved ? puzzles.filter((puzzle) => puzzle.explanation).map(({ id }) => id) : []);
      const pageEntry = page.getByRole('textbox', { name: '页码' });
      await pageEntry.fill('3');
      await pageEntry.press('Enter');
      const frame = page.locator('.page-frame').first();
      const pageWidth = await page
        .locator('.reader-page')
        .first()
        .evaluate((element) => (element as HTMLElement).offsetWidth);
      await page.getByLabel('缩放', { exact: true }).selectOption('150');
      await expect
        .poll(async () => (await frame.boundingBox())!.width)
        .toBeCloseTo(pageWidth * (width > 850 ? 2.25 : 1.5), 0);
      const input = page.locator('#answer-15');
      if (!solved) await input.fill('保留这份草稿');
      await input.focus();
      const before = await page.evaluate(() => ({
        top: document.querySelector('.reader-viewport')!.scrollTop,
        value: (document.querySelector('#answer-15') as HTMLInputElement).value,
        groups: [...document.querySelectorAll('.page-problems')].map((group) =>
          [...group.querySelectorAll<HTMLElement>('.problem')].map((card) => card.dataset.puzzleId),
        ),
        storage: localStorage.getItem('pqr:three-elimination:progress:v1'),
      }));
      await page.evaluate(() => {
        window.addEventListener('beforeprint', () => {
          const sheets = [...document.querySelectorAll<HTMLElement>('.reader-page')];
          const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
          const proof = document.querySelector<HTMLElement>('.proof');
          document.documentElement.dataset.printSnapshot = JSON.stringify({
            pages: sheets.length,
            ids: [...document.querySelectorAll<HTMLElement>('.problem')].map((card) =>
              Number(card.dataset.puzzleId),
            ),
            fits: sheets.every((sheet) => sheet.offsetHeight <= 1002),
            firstPageTopPadding: parseFloat(getComputedStyle(sheets[0]).paddingTop),
            abstractAlign: getComputedStyle(document.querySelector('.abstract p')!).textAlign,
            explanationAlign: proof
              ? getComputedStyle(proof.querySelector('.explanation, .question-prose') ?? proof)
                  .textAlign
              : null,
            proofRatio: proof ? parseFloat(getComputedStyle(proof).fontSize) / rootSize : null,
            placeholderColor: getComputedStyle(
              document.querySelector('#answer-1')!,
              '::placeholder',
            ).color,
          });
        });
      });
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      const printed = JSON.parse((await page.locator('html').getAttribute('data-print-snapshot'))!);
      // Chromium writes a /Page object for every physical PDF page, including blank pages.
      const physicalPages = [...pdf.toString('latin1').matchAll(/\/Type \/Page\b/g)].length;
      expect(physicalPages).toBe(printed.pages);
      expect(printed.ids).toEqual(puzzles.map((puzzle) => puzzle.id));
      expect(printed.fits).toBeTruthy();
      expect(printed.firstPageTopPadding).toBeGreaterThan(40);
      expect(printed.abstractAlign).toBe('justify');
      if (solved) {
        expect(printed.explanationAlign).toBe('justify');
        expect(printed.proofRatio).toBeCloseTo(0.94, 2);
      }
      expect(printed.placeholderColor).toBe('rgba(0, 0, 0, 0)');
      await expect(input).toHaveValue(before.value);
      await expect(input).toBeFocused();
      await expect
        .poll(() => page.locator('.reader-viewport').evaluate((element) => element.scrollTop))
        .toBeCloseTo(before.top, 0);
      expect(
        await page
          .locator('.page-problems')
          .evaluateAll((groups) =>
            groups.map((group) =>
              [...group.querySelectorAll<HTMLElement>('.problem')].map(
                (card) => card.dataset.puzzleId,
              ),
            ),
          ),
      ).toEqual(before.groups);
      expect(
        await page.evaluate(() => localStorage.getItem('pqr:three-elimination:progress:v1')),
      ).toBe(before.storage);
      await expect(page.getByLabel('缩放', { exact: true })).toHaveValue('150');
      await expect(page.getByLabel('缩放', { exact: true })).toBeVisible();
      await expect(page.getByRole('dialog')).toBeHidden();
    });
  }
}

test('fifth edition print: hides print entry in incompatible webviews', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50',
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto('/three-elimination/');
  await expect(page.getByRole('button', { name: '打印' })).toHaveCount(0);
  await expect(
    page.locator('.reader-toolbar').getByRole('link', { name: '返回 PQR 存档首页' }),
  ).toBeVisible();
  await context.close();
});
