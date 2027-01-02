import { Page, expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

/**
 * The default view of the pages with a menu on the left, and that a click in the menu always shows the top of what was
 * picked, also when its analysis arrives while the page is still moving.
 */
const names = ['Alpha', 'Bravo', 'Carol'];
const etfs = names.map((name, index) => ({
  id: index + 1,
  symbol: name.slice(0, 3).toUpperCase(),
  name: `${name} Fund`,
  favorite: index < 2,
}));
const latest = (rows: object[]): Stub => ({
  url: /\/api\/analyses\/latest/,
  body: rows.map((row) => ({
    provider: 'GROQ',
    generatedAt: '2026-12-20T10:00:00Z',
    attractiveness: 'HIGH',
    riskLevel: 'MEDIUM',
    summary: 'A summary of the analysis that is long enough to need more than one line in a narrow card. '.repeat(3),
    ...row,
  })),
});
const prices: Stub = {
  url: /\/saved-prices$/,
  method: 'POST',
  body: etfs.map(({ symbol }, index) => ({ symbol, price: 100.5 + index, changePercentage: 1.25 - index, priceDate: '2026-12-28' })),
};
const catalog = (market: string): Stub => ({
  url: new RegExp(`/etf-catalog/${market}`),
  body: {
    market,
    categories: names.map((name, index) => ({
      id: index + 1,
      kind: 'TYPE',
      name,
      sortOrder: index,
      etfIds: [1, 2, 3],
      favorite: index === 1,
    })),
    etfs,
  },
});
const sectors: Stub = {
  url: /\/api\/research\/sectors\?/,
  body: names.map((name, index) => ({
    id: index + 1,
    name,
    description: null,
    builtIn: true,
    savedProviders: index ? [] : ['GROQ'],
    lastGeneratedAt: index ? null : '2026-12-20T10:00:00Z',
  })),
};
const typeAnalyses = latest([
  { kind: 'ETF_TYPE', key: 'Carol', name: 'Carol' },
  { kind: 'ETF', key: 'ALP', name: 'Alpha Fund' },
]);
const sectorAnalyses = latest([
  { kind: 'SECTOR', key: '1', name: 'Alpha' },
  { kind: 'INDUSTRY', key: '9', name: 'Small parts', sectorId: 2, sectorName: 'Bravo' },
]);

const pages: { name: string; route: string; pick: string; shows: string[]; stubs: Stub[] }[] = [
  {
    name: 'etfs-us',
    route: '/etfs/us',
    pick: '.etf-group-head .type-pick',
    shows: ['Your favorite ETFs', 'Top risers', 'Top fallers', 'Saved prices of', 'Carol'],
    stubs: [catalog('us'), prices, typeAnalyses],
  },
  {
    name: 'etfs-india',
    route: '/etfs/india',
    pick: '.etf-group-head .type-pick',
    shows: ['₹100.5', '+1.25%', 'Attractiveness: High'],
    stubs: [catalog('india'), prices, typeAnalyses],
  },
  {
    name: 'crypto',
    route: '/crypto',
    pick: '.etf-group-head .type-pick',
    shows: ['Your favorite coins', 'All groups', '3 coins', 'Latest AI analyses'],
    stubs: [
      {
        url: /\/crypto-catalog/,
        body: {
          categories: names.map((name, index) => ({ id: index + 1, name, sortOrder: index, coinIds: [1, 2, 3], favorite: index === 1 })),
          coins: etfs,
        },
      },
      latest([{ kind: 'COIN', key: 'ALP', name: 'Alpha' }]),
    ],
  },
  {
    name: 'ipo',
    route: '/ipo',
    pick: '.ipo-pick',
    shows: ['Coming next', 'Biggest coming', 'Recently priced', 'Attractiveness: High'],
    stubs: [
      {
        url: /\/api\/ipo\/us(\?|$)/,
        body: names.map((name, index) => ({
          market: 'US',
          id: name,
          name,
          status: 'expected',
          date: `2099-01-0${index + 1}`,
          priceLow: 10,
          priceHigh: 12,
          offerSize: 1e8 * (index + 1),
          currency: 'USD',
        })),
      },
      latest([{ kind: 'IPO', key: 'Bravo' }]),
    ],
  },
  {
    name: 'sectors-us',
    route: '/sectors/us',
    pick: '.sector-list .sector-pick',
    shows: ['Your favorite sectors', 'Not analysed yet', 'Bravo › Small parts'],
    stubs: [
      sectors,
      sectorAnalyses,
      { url: /\/favorite-sectors\//, body: { sectorIds: [1] } },
      { url: /\/sector-order\//, body: { sectorIds: [] } },
    ],
  },
  {
    name: 'sectors-india',
    route: '/sectors/india',
    pick: '.sector-list .sector-pick',
    shows: ['Your favorite sectors', 'Not analysed yet'],
    stubs: [
      sectors,
      sectorAnalyses,
      { url: /\/favorite-sectors\//, body: { sectorIds: [1] } },
      { url: /\/sector-order\//, body: { sectorIds: [] } },
    ],
  },
  {
    name: 'funds',
    route: '/mutual-funds',
    pick: '.etf-group-head .type-pick',
    shows: ['Top funds by size', 'Top fund houses'],
    stubs: [
      {
        url: /\/api\/mutual-funds\/groups/,
        body: {
          groups: [
            {
              name: 'Equity',
              fundCount: 3,
              categories: names.map((name) => ({ key: name, group: 'Equity', name, helperText: null, fundCount: 1, aumCrore: 1 })),
            },
          ],
          fundCount: 3,
          dataAsOf: null,
        },
      },
    ],
  },
];

/** An analysis of any kind: only long text parts, every fixed field empty. */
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
  marketSize: { unit: null, points: [] },
  swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
  verdict: null,
  performance: null,
  taxation: null,
  sections: Array.from({ length: 8 }, (_, index) => ({
    title: `Part ${index}`,
    text: 'A longer text that wraps over a few lines. '.repeat(30),
    bullets: [],
    columns: [],
    rows: [],
  })),
};
const answer = (analyses: object[]) => ({ analyses, pending: [], failures: [], providers: [] });

/** Answers every analysis after a wait that the test changes as it goes. */
async function answerAnalyses(page: Page, analyses: object[]): Promise<{ wait: number }> {
  const speed = { wait: 0 };
  await page.route(/\/analys[ei]s(\?|$)/, async (route) => {
    await new Promise((done) => setTimeout(done, speed.wait));
    await route.fulfill({ json: answer(analyses) }).catch(() => undefined); // A newer pick cancels the older call.
  });
  return speed;
}

/** The ETF and Crypto menus open on the favorites: switches them to the list of everything. */
async function showWholeMenu(page: Page, name: string): Promise<void> {
  if (name.startsWith('etfs') || name === 'crypto') {
    await page.locator('.sector-list').getByRole('button', { name: 'All', exact: true }).click();
  }
}

for (const market of ['us', 'india']) {
  test(`each ETF picked after another shows itself, without any analysis (${market})`, async ({ page }) => {
    await stubBackends(page, [catalog(market), prices, typeAnalyses]);
    await answerAnalyses(page, []);
    await page.goto(`/etfs/${market}`);
    await showWholeMenu(page, 'etfs');
    await page.locator('.etf-group-head .type-pick').first().click();
    const detail = page.locator('.sector-detail');
    for (const { symbol } of [...etfs, etfs[0]]) {
      await page.locator('.industry-list .sector-pick', { hasText: symbol }).click();
      await expect(detail.getByRole('heading', { name: `No analysis yet for ${symbol}` })).toBeVisible();
      await expect(detail.getByRole('region', { name: `Price of ${symbol}` })).toContainText('Price of');
      await page.screenshot({ path: `test-results/etf-${market}-${symbol}.png` });
    }
  });
}

/** What a page translator does: every text is replaced by an element of its own, which Angular does not know. */
async function translate(page: Page): Promise<void> {
  await page.locator('.sector-detail').evaluate((panel) => {
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) {
      texts.push(walker.currentNode as Text);
    }
    for (const text of texts.filter(({ data }) => data.trim())) {
      const translated = document.createElement('font');
      translated.textContent = text.data;
      text.replaceWith(translated);
    }
  });
}

for (const market of ['us', 'india']) {
  test(`a translated page still shows each ETF and type that is picked (${market})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [catalog(market), prices, typeAnalyses]);
    await answerAnalyses(page, []);
    await page.goto(`/etfs/${market}`);
    await showWholeMenu(page, 'etfs');
    const title = page.locator('#etf-ai-title');
    for (const name of names) {
      await page.locator('.etf-group-head .type-pick', { hasText: name }).click();
      await expect(title).toHaveText(name);
      await translate(page);
    }
    for (const { symbol, name } of [...etfs, etfs[0]]) {
      await page.locator('.industry-list .sector-pick', { hasText: symbol }).click();
      await expect(title).toContainText(name);
      await translate(page);
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [1440, 390]) {
  for (const { name, route, pick, shows, stubs } of pages) {
    test(`the ${name} page opens on its default view (${width})`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.setViewportSize({ width, height: 850 });
      await stubBackends(page, stubs);
      await answerAnalyses(page, []);
      await page.goto(route);
      const detail = page.locator('.sector-detail');
      for (const text of shows) {
        await expect(detail.getByText(text).first()).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/default-${name}-${width}.png`, fullPage: true });

      const home = page.locator('app-menu-home button');
      await showWholeMenu(page, name);
      await expect(home).toHaveAttribute('aria-current', 'true');
      await page
        .locator(pick)
        .first()
        .evaluate((row: HTMLElement) => row.click());
      await expect(detail.getByText('No analysis yet')).toBeVisible();
      await page.screenshot({ path: `test-results/default-${name}-empty-${width}.png`, fullPage: true });
      await expect(home).not.toHaveAttribute('aria-current', 'true');
      await home.click();
      await expect(detail.getByText(shows[0]).first()).toBeVisible();
      expect(errors).toEqual([]);
    });

    test(`a click in the ${name} menu shows the top of what was picked (${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await stubBackends(page, stubs);
      const speed = await answerAnalyses(page, [{ provider: 'GROQ', model: 'test', generatedAt: '2026-12-20T10:00:00Z', content }]);
      await page.goto(route);
      await showWholeMenu(page, name);
      const rows = page.locator(pick);
      const open = (index: number) => rows.nth(index).evaluate((row: HTMLElement) => row.click());
      const part = page.getByRole('heading', { name: 'Part 6' });
      await open(0);
      await expect(part).toBeVisible();

      let index = 0;
      for (const wait of [10, 150, 300, 600]) {
        speed.wait = wait;
        await part.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(part).toBeInViewport();
        index = (index + 1) % names.length;
        await open(index);
        await page.waitForTimeout(wait + 150);
        await expect(part).toBeAttached();
        await expect(page.locator('.sector-detail h2').filter({ hasText: names[index] }).first()).toBeInViewport();
        const top = await page.locator('.sector-detail').evaluate((element) => element.getBoundingClientRect().top);
        expect(top, `answer after ${wait} ms`).toBeGreaterThan(-1);
        expect(top, `answer after ${wait} ms`).toBeLessThan(300);
      }
    });
  }
}
