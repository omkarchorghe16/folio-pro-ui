import { Page, expect, test } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

/** Every AI analysis is one column of topics, drawn where it can be (src/styles/_analysis-layout.scss). */

const columns = ['Year', 'Revenue'];
const smallTable = {
  title: 'Revenue by year',
  text: null,
  bullets: [],
  columns,
  rows: [{ cells: ['2025', '$10B'] }, { cells: ['2026', '$12B'] }],
};
const wideTable = {
  title: 'Business risks',
  text: 'A longer text that wraps over a few lines. '.repeat(10),
  bullets: [],
  columns: ['Risk', 'Effect'],
  rows: [{ cells: ['Tariffs', 'Costs rise and the margin falls for a few quarters. '.repeat(8)] }],
};
const sections = [smallTable, wideTable];
const written = { provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z' };

const stock = {
  summary: 'Apple sells phones. '.repeat(30),
  business: null,
  keyFacts: [
    { label: 'Founded', value: '1976', note: null },
    { label: 'Employees', value: '160,000', note: 'estimate' },
  ],
  segments: [{ name: 'Phones', percent: 60, note: null }],
  performance: {
    asOf: null,
    returns: [
      { period: '1 year', percent: 20 },
      { period: '5 years', percent: -10 },
    ],
    risk: [],
    notes: null,
  },
  strengths: Array.from({ length: 30 }, (_, index) => `Strength ${index}`),
  weaknesses: ['One product'],
  drivers: [],
  risks: [{ title: 'Tariffs', level: 'HIGH', detail: 'Costs rise.' }],
  peers: [],
  valuation: 'Fair.',
  outlook: 'Steady.',
  verdict: null,
  notes: null,
  sections,
};

const sector = {
  summary: 'Banks lend money. '.repeat(30),
  businessModel: null,
  keyMetrics: [{ label: 'Loans', value: '$12T', note: null }],
  marketSize: { unit: 'USD billion', points: [2024, 2025, 2026].map((year) => ({ year, value: year - 1900, forecast: year > 2025 })) },
  segments: [{ name: 'Retail', sharePercent: 60 }],
  industries: [{ name: 'Regional banks', description: 'Local loans', growthPercent: 4, outlook: 'POSITIVE' }],
  valueChain: [],
  companies: [{ name: 'Big Bank', symbol: null, role: 'Leader' }],
  growthDrivers: [{ title: 'Rates', detail: 'Higher margins' }],
  risks: [{ title: 'Defaults', detail: 'Bad loans' }],
  swot: { strengths: ['Deposits'], weaknesses: ['Costs'], opportunities: ['Apps'], threats: ['Fintech'] },
  developments: [],
  competition: null,
  outlook: null,
  sections,
};

/** The cards from top to bottom, and how much of its card each table takes. */
function layoutOf(page: Page) {
  return page.locator('.research-card').evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      const table = card.querySelector('table')?.getBoundingClientRect();
      return {
        title: card.querySelector('h3, h4')?.textContent?.trim() ?? '',
        left: Math.round(box.left),
        top: box.top,
        bottom: box.bottom,
        width: box.width,
        tableShare: table ? table.width / box.width : null,
        hidesText: [...card.children].some((part) => part.tagName !== 'DIV' && part.scrollHeight > part.clientHeight + 2),
      };
    }),
  );
}

for (const size of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]) {
  for (const kind of ['stock', 'sector'] as const) {
    test(`a ${kind} analysis is one column and draws its figures (${size.name})`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.setViewportSize(size);
      const answer = { market: 'US', pending: [], failures: [], providers: [] };
      const items = [{ id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false }];
      await stubBackends(page, [
        {
          url: /\/api\/v1\/watchlists\?.*market=US/,
          body: [{ id: 1, name: 'Core', market: 'US', currency: 'USD', userId: 7, isFavorite: false, items }],
        },
        { url: /\/api\/stocks\/us\/analysis/, body: { ...answer, symbol: 'AAPL', analyses: [{ ...written, content: stock }] } },
        {
          url: /\/api\/research\/sectors\/7\/analyses/,
          body: { ...answer, sectorId: 7, sectorName: 'Banking', description: null, analyses: [{ ...written, content: sector }] },
        },
        {
          url: /\/api\/research\/sectors\?/,
          body: [{ id: 7, name: 'Banking', description: null, builtIn: true, savedProviders: ['GROQ'] }],
        },
      ]);
      await page.goto(kind === 'stock' ? '/stock/us/AAPL' : '/sectors/us');
      if (kind === 'sector') {
        await page.getByRole('button', { name: 'Banking', exact: true }).click();
      }
      await expect(page.locator('.research-card').filter({ hasText: 'Revenue by year' })).toBeVisible();

      const cards = await layoutOf(page);
      expect(cards.length).toBeGreaterThan(6);
      expect(new Set(cards.map(({ left }) => left)).size).toBe(1);
      expect(cards.filter((card, index) => index > 0 && card.top < cards[index - 1].bottom)).toEqual([]);
      expect(cards.filter(({ hidesText }) => hidesText)).toEqual([]);
      const share = (title: string) => cards.find((card) => card.title === title)!.tableShare!;
      expect(share('Business risks')).toBeGreaterThan(0.8);
      // A table of one measure is drawn, and the table that would say the same is left out.
      const drawn = page.locator('.research-card').filter({ hasText: 'Revenue by year' });
      await expect(drawn.locator('app-figure-bars li')).toHaveCount(2);
      await expect(drawn).toContainText('$12B');
      await expect(drawn.locator('table')).toHaveCount(0);
      // Listen, Compare with and Fetch AI stay below the top bar at the end of the analysis too.
      await page.locator('.research-card').last().scrollIntoViewIfNeeded();
      const bar = (await page.locator('.topbar').boundingBox())!;
      const header = page.locator('.stock-ai > .detail-header, app-sector-detail > .detail-header');
      await expect.poll(async () => Math.abs((await header.boundingBox())!.y - bar.height)).toBeLessThan(2);
      await expect(header.getByRole('button', { name: 'Fetch AI' })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

      await page.screenshot({ path: `test-results/analysis-${kind}-${size.name}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
  }
}

for (const width of [1280, 390]) {
  test(`Fetch AI cannot be pressed for an analysis of today, and can for an older one (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const answer = { market: 'US', symbol: 'AAPL', pending: [], failures: [], providers: [] };
    let generatedAt = new Date().toISOString();
    const items = [{ id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false }];
    await stubBackends(page, [
      {
        url: /\/api\/v1\/watchlists\?.*market=US/,
        body: [{ id: 1, name: 'Core', market: 'US', currency: 'USD', userId: 7, isFavorite: false, items }],
      },
    ]);
    await page.route(/\/api\/stocks\/us\/analysis/, (route) =>
      route.fulfill({ json: { ...answer, analyses: [{ ...written, generatedAt, content: stock }] } }),
    );
    await page.goto('/stock/us/AAPL');
    const button = page.getByRole('button', { name: 'Fetch AI' });
    await expect(page.getByText('Analysed today. You can fetch a new one tomorrow.')).toBeVisible();
    await expect(button).toBeDisabled();
    await page.screenshot({ path: `test-results/fetch-today-${width}.png` });

    generatedAt = written.generatedAt;
    await page.reload();
    await expect(button).toBeEnabled();
    await expect(page.getByText('Analysed today.')).toHaveCount(0);
  });
}
