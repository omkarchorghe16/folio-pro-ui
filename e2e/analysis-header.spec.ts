import { Page, expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

/** Wherever an analysis can be heard, its name, Listen and Pause stay on top while it scrolls: on its page and in a popup. */
const sections = Array.from({ length: 8 }, (_, index) => ({
  title: `Part ${index}`,
  text: 'A longer text that wraps over a few lines. '.repeat(20),
  bullets: [],
  columns: [],
  rows: [],
}));
/** Holds every field of every kind of analysis, nearly all of them empty. */
const content = {
  summary: 'A summary. '.repeat(40),
  ...Object.fromEntries(
    (
      'keyFacts segments strengths weaknesses drivers risks peers holdings sectors alternatives usedFor categoryStats composition topHoldings ' +
      'howItWorks indices countries developments calendarYears issuers etfs leaders opportunities useCases stats technology coins competitors funds ' +
      'highlights useOfProceeds redFlags checklist keyMetrics industries valueChain companies growthDrivers stocks news ' +
      'comparisons bestEtfs worstEtfs fundAlternatives sources'
    )
      .split(' ')
      .map((field) => [field, []]),
  ),
  taxation: null,
  marketSize: { unit: null, points: [] },
  swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
  performance: null,
  verdict: null,
  sections,
};
const answer = {
  analyses: [{ provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content }],
  pending: [],
  failures: [],
  providers: [],
};
const fund = { schemeCode: '100001', name: 'Sample House Nifty Midcap 150 Momentum 50 Index Fund Direct Growth' };
const stubs: Stub[] = [
  { url: /\/analys[ei]s(\?|$)/, body: answer },
  {
    url: /\/api\/v1\/watchlists\?.*market=US/,
    body: [
      {
        id: 1,
        name: 'Core',
        market: 'US',
        currency: 'USD',
        userId: 7,
        isFavorite: false,
        items: [{ id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false }],
      },
    ],
  },
  { url: /watchlist-column-preferences$/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
  { url: /\/api\/research\/sectors\?/, body: [{ id: 7, name: 'Banking', description: null, builtIn: true, savedProviders: ['GROQ'] }] },
  {
    url: /\/etf-catalog\/us/,
    body: {
      market: 'US',
      categories: [{ id: 1, kind: 'TYPE', name: 'Gold', sortOrder: 1, etfIds: [10], favorite: false }],
      etfs: [{ id: 10, symbol: 'GLD', name: 'Gold Shares', favorite: true }],
    },
  },
  {
    url: /\/crypto-catalog/,
    body: {
      categories: [{ id: 1, name: 'Layer 1', sortOrder: 1, coinIds: [5], favorite: false }],
      coins: [{ id: 5, symbol: 'BTC', name: 'Bitcoin', favorite: false }],
    },
  },
  {
    url: /\/api\/ipo\/us(\?|$)/,
    body: [{ market: 'US', id: 'x', name: 'Newco', status: 'expected', date: '2027-01-20', currency: 'USD' }],
  },
  { url: /\/api\/mutual-funds\/funds\?/, body: { funds: [fund], page: 0, size: 25, total: 1 } },
  {
    url: /\/api\/mutual-funds\/funds\/100001$/,
    body: {
      ...fund,
      amc: { code: 'S', name: 'Sample House', fundCount: 1 },
      category: { key: 'flexi', group: 'Equity', name: 'Flexi Cap' },
      returns: {},
      managers: [],
      plans: [],
      assetAllocation: [],
      sectorAllocation: [],
      holdings: [],
    },
  },
  {
    url: /\/api\/mutual-funds\/groups/,
    body: {
      groups: [
        {
          name: 'Equity',
          fundCount: 1,
          categories: [{ key: 'flexi', group: 'Equity', name: 'Flexi Cap', helperText: null, fundCount: 1, aumCrore: 1 }],
        },
      ],
      fundCount: 1,
      dataAsOf: '2026-12-24',
    },
  },
];

const press = (page: Page, name: RegExp) => page.locator('.sector-list').getByRole('button', { name }).first().click();
/** Opens each kind of analysis; `name` is what its header must go on showing. */
const places: { kind: string; name: string; open: (page: Page) => Promise<unknown> }[] = [
  { kind: 'stock', name: 'Apple', open: (page) => page.goto('/stock/us/AAPL') },
  { kind: 'sector', name: 'Banking', open: async (page) => (await page.goto('/sectors/us'), press(page, /^Banking$/)) },
  {
    kind: 'etf-type',
    name: 'Gold',
    open: async (page) => (await page.goto('/etfs/us'), await press(page, /^All$/), press(page, /▸ Gold/)),
  },
  {
    kind: 'etf',
    name: 'Gold Shares',
    open: async (page) => (await page.goto('/etfs/us'), press(page, /^GLD/)),
  },
  { kind: 'coin-group', name: 'Layer 1', open: async (page) => (await page.goto('/crypto'), press(page, /▸ Layer 1/)) },
  {
    kind: 'coin',
    name: 'Bitcoin',
    open: async (page) => (await page.goto('/crypto'), await press(page, /▸ Layer 1/), press(page, /^BTC/)),
  },
  { kind: 'fund-category', name: 'Flexi Cap', open: async (page) => (await page.goto('/mutual-funds'), press(page, /▸ Flexi Cap/)) },
  { kind: 'fund', name: 'Sample House Nifty', open: (page) => page.goto('/mutual-funds?fund=100001') },
  { kind: 'ipo', name: 'Newco', open: async (page) => (await page.goto('/ipo'), press(page, /^Newco/)) },
];

for (const width of [1440, 390]) {
  for (const { kind, name, open } of places) {
    test(`the header of a ${kind} analysis stays on top with its name and Listen (${width})`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.setViewportSize({ width, height: 844 });
      await stubBackends(page, stubs);
      await open(page);
      const header = page.locator('.detail-header').filter({ has: page.locator('app-sector-audio') });
      const listen = header.getByRole('button', { name: 'Listen' });
      await expect(listen).toBeVisible();

      // Opening something scrolls by itself at first, so scroll until the page stands still with the header on top.
      await expect(async () => {
        await page
          .getByRole('heading', { name: 'Part 4' })
          .evaluate((part) => part.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForTimeout(150);
        const bar = (await page.locator('.topbar').boundingBox())!;
        expect(Math.abs((await header.boundingBox())!.y - bar.height)).toBeLessThan(2);
        await expect(page.getByRole('heading', { name: 'Part 4' })).toBeInViewport({ timeout: 100 });
      }).toPass();
      await expect(listen).toBeInViewport();
      await page.screenshot({ path: `test-results/header-${kind}-${width}.png` });
      await expect(header.getByText(name).filter({ visible: true }).first()).toBeInViewport();

      await header.getByRole('button', { name: 'Minimize AI analysis' }).click();
      await page.locator('app-analysis-dock .restore').click();
      const popup = page.getByRole('dialog');
      await popup.getByRole('heading', { name: 'Part 4' }).evaluate((part) => part.scrollIntoView({ block: 'center' }));
      await expect(popup.getByRole('button', { name: 'Listen' })).toBeInViewport();
      await expect(popup.locator('.modal-header').getByText(name).first()).toBeInViewport();
      await page.screenshot({ path: `test-results/header-${kind}-popup-${width}.png` });
      expect(errors).toEqual([]);
    });
  }
}
