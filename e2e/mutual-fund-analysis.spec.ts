import { Page, expect, test } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

/** On the Mutual Funds page Listen and Pause stay on top while the analysis scrolls, and the text uses the whole card. */

const sentence = 'The fund buys companies of every size and keeps them for years. ';
const metric = (label: string) => ({ label, value: '1.2%', note: null });
const content = {
  summary: sentence.repeat(12),
  whatItIs: sentence.repeat(6),
  keyFacts: ['NAV', 'AUM', 'Cost', 'Benchmark', 'Exit load', 'Launched'].map(metric),
  funds: [1, 2, 3].map((number) => ({ name: `Sample Fund ${number}`, amc: 'Sample House', note: sentence })),
  portfolio: null,
  performance: { asOf: null, summary: sentence.repeat(6), risk: ['Alpha', 'Beta'].map(metric) },
  drivers: [],
  risks: [1, 2, 3, 4].map((number) => ({ title: `Risk ${number}`, level: 'HIGH', detail: sentence })),
  alternatives: [],
  suitability: sentence.repeat(6),
  taxation: null,
  verdict: null,
  notes: null,
  sections: [
    {
      title: 'Sector split',
      text: sentence.repeat(6),
      bullets: ['One', 'Two'],
      columns: ['Sector', 'Share'],
      rows: Array.from({ length: 10 }, (_, row) => ({ cells: [`Sector ${row}`, `${row + 1}%`] })),
    },
  ],
};

async function openAnalysis(page: Page): Promise<void> {
  const category = { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap', helperText: null, fundCount: 1, aumCrore: 1 };
  const fund = { schemeCode: '100001', name: 'Sample Flexi Cap Fund', nav: 25, navDate: '2026-12-24' };
  const analyses = [{ provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content }];
  // A voice that reads on only when the test says so.
  await page.addInitScript(() => {
    const voice = { spoken: null as SpeechSynthesisUtterance | null };
    Object.assign(window, { voice });
    class Utterance {
      constructor(readonly text: string) {}
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: (piece: SpeechSynthesisUtterance) => (voice.spoken = piece), cancel: () => (voice.spoken = null) },
    });
  });
  await stubBackends(page, [
    { url: /\/api\/mutual-funds\/funds\?/, body: { funds: [fund], page: 0, size: 25, total: 1 } },
    { url: /\/api\/mutual-funds\/analysis/, body: { analyses, pending: [], failures: [], providers: [] } },
    {
      url: /\/api\/mutual-funds\/groups/,
      body: { groups: [{ name: 'Equity', fundCount: 1, categories: [category] }], fundCount: 1, dataAsOf: '2026-12-24' },
    },
  ]);
  await page.goto('/mutual-funds');
  await page.getByRole('button', { name: /Flexi Cap \(1\)/ }).click();
  await expect(page.getByRole('heading', { name: 'AI analysis' })).toBeVisible();
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`Pause stays in reach while a fund analysis is read and scrolled (${size.width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize(size);
    await openAnalysis(page);
    await page.getByRole('button', { name: 'Listen' }).click();

    // Each word must be drawn where it stands, not hidden under the header.
    const hidden = await page.evaluate(() => {
      const voice = (window as unknown as { voice: { spoken: SpeechSynthesisUtterance | null } }).voice;
      const covered: string[] = [];
      for (let pieces = 0; voice.spoken && pieces < 60; pieces++) {
        const piece = voice.spoken;
        for (const word of piece.text.matchAll(/\S+/g)) {
          piece.onboundary?.({ name: 'word', charIndex: word.index, charLength: word[0].length } as SpeechSynthesisEvent);
          const range = [...(CSS.highlights.get('narration-word') ?? [])][0] as Range | undefined;
          const box = range?.getBoundingClientRect();
          const drawn = box && document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
          if (range && !drawn?.contains(range.startContainer)) {
            covered.push(`${piece.text.slice(0, 30)}: ${word[0]}`);
          }
        }
        voice.spoken = null;
        // The last pieces stay unread, so that Pause is still offered.
        if (pieces < 25) {
          piece.onend?.({} as SpeechSynthesisEvent);
        }
      }
      return covered.slice(0, 5);
    });
    expect(hidden).toEqual([]);

    const header = page.locator('app-mf-analysis .detail-header');
    await page.locator('app-mf-analysis .research-card').last().scrollIntoViewIfNeeded();
    const topBar = (await page.locator('.topbar').boundingBox())!;
    await expect.poll(async () => Math.abs((await header.boundingBox())!.y - topBar.height)).toBeLessThan(2);
    await page.screenshot({ path: `test-results/fund-analysis-${size.width}.png` });
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test(`a fund analysis uses the whole width of its cards (${size.width})`, async ({ page }) => {
    await page.setViewportSize(size);
    await openAnalysis(page);

    const unused = await page.locator('app-mf-analysis .research-card').evaluateAll((cards) =>
      cards.flatMap((card) => {
        const style = getComputedStyle(card);
        const inside = card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return [...card.querySelectorAll('app-fact-tiles, app-verdict-dials, app-analysis-text, app-point-cards, .ipo-ai-list, table')].map(
          (part) => Math.round(inside - part.getBoundingClientRect().width),
        );
      }),
    );
    expect(unused.length).toBeGreaterThan(8);
    unused.forEach((pixels) => expect(pixels).toBeLessThanOrEqual(2));
    const rail = (await page.locator('.tool-rail').boundingBox())!;
    const card = (await page.locator('app-mf-analysis .research-card').first().boundingBox())!;
    expect(card.x + card.width).toBeLessThanOrEqual(rail.x);
  });
}

test('the minimized window of a fund analysis keeps its header on top too', async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole('button', { name: 'Minimize AI analysis' }).click();
  await page
    .getByRole('region', { name: 'Minimized AI analyses' })
    .getByRole('button', { name: /^Flexi Cap/ })
    .click();

  const body = page.getByRole('dialog').locator('.ai-analysis-body');
  await expect(body).toContainText('Summary');
  await body.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await expect(body.getByRole('button', { name: 'Listen' })).toBeInViewport();
  await page.screenshot({ path: 'test-results/fund-analysis-window.png' });
  // A category is not one fund, so there is nothing to compare it with.
  await expect(body.getByRole('link', { name: /Compare with/ })).toHaveCount(0);
});
