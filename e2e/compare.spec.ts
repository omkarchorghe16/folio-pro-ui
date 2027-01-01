import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

/** The Compare page: pick two, see them side by side, and ask the AI only for the side that has no analysis. */
const providers = [{ provider: 'GEMINI', configured: true }];
const content = {
  summary: 'Follows the 500 largest US companies.',
  objective: null,
  keyFacts: [{ label: 'Expense Ratio', value: '0.09%', note: null }],
  holdings: [],
  sectors: [],
  performance: null,
  drivers: [],
  risks: [{ title: 'Concentration', level: 'HIGH', detail: 'A few companies weigh most.' }],
  alternatives: [],
  suitability: null,
  taxation: null,
  verdict: null,
  notes: 'Check the factsheet.',
  stocks: [
    {
      name: 'Sample Chips With A Long Company Name',
      symbol: 'CHIP',
      capSize: 'LARGE',
      sector: 'Information Technology',
      weightPercent: 7.1,
      marketCap: '$3 trillion',
      peRatio: '30',
      returnOnEquity: '40%',
      revenueGrowth: '12%',
      dividendYield: '0.5%',
    },
  ],
};
const saved = (cost: string) => ({
  analyses: [
    {
      provider: 'GEMINI',
      model: 'test',
      generatedAt: '2026-12-29T10:00:00Z',
      content: { ...content, keyFacts: [{ ...content.keyFacts[0], value: cost }] },
    },
  ],
  pending: [],
  failures: [],
  providers,
});
const stubs: Stub[] = [
  {
    url: /\/api\/us\/nasdaq\/symbols\?.*query=spy.*type=ETF/i,
    body: [{ symbol: 'SPY', name: 'SPDR S&P 500', type: 'ETF', exchange: null }],
  },
  {
    url: /\/api\/us\/nasdaq\/symbols\?.*query=voo.*type=ETF/i,
    body: [{ symbol: 'VOO', name: 'Vanguard S&P 500', type: 'ETF', exchange: null }],
  },
  {
    url: /\/api\/market\/us/,
    method: 'POST',
    body: {
      rows: [
        { symbol: 'SPY', price: { value: 612.5, source: 'Finnhub' } },
        { symbol: 'VOO', price: { value: 563.1, source: 'Finnhub' } },
      ],
      refreshing: [],
    },
  },
  { url: /\/api\/etfs\/us\/analysis\?.*symbol=SPY/, body: saved('0.09%') },
  { url: /\/api\/etfs\/us\/analysis\?.*symbol=VOO/, method: 'GET', body: { analyses: [], pending: [], failures: [], providers } },
  { url: /\/api\/etfs\/us\/analysis\?provider=AUTO/, method: 'POST', body: saved('0.03%') },
];

for (const width of [1280, 390]) {
  test(`compares two ETFs at ${width}px and fetches the missing analysis`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, stubs);
    await page.goto('/compare');
    await page.getByRole('button', { name: 'India', exact: true }).click();
    await expect(page.getByRole('tab')).toHaveText(['Stocks', 'ETFs', 'Mutual funds']);
    await page.getByRole('button', { name: 'US', exact: true }).click();
    await expect(page.getByRole('tab')).toHaveText(['Stocks', 'ETFs', 'Crypto']);
    await page.getByRole('tab', { name: 'ETFs' }).click();
    await page.getByRole('combobox', { name: 'First ETF' }).fill('spy');
    await page.getByRole('option', { name: /SPY/ }).click();
    await page.getByRole('combobox', { name: 'Second ETF' }).fill('voo');
    await expect(page.getByRole('option', { name: /VOO/ })).toBeVisible();
    await page.keyboard.press('Enter');

    const second = page.getByRole('region', { name: 'Second ETF' });
    await expect(second).toContainText('Not analysed yet');
    // The first has a saved analysis, so there is nothing to fetch.
    const first = page.getByRole('region', { name: 'First ETF' });
    await expect(first).toContainText('This is the saved analysis');
    await expect(first.getByRole('button', { name: 'Fetch AI' })).toHaveCount(0);
    await second.getByRole('button', { name: 'Fetch AI' }).click();

    const row = page.getByRole('row', { name: /Expense Ratio/ });
    await expect(row.getByRole('cell').first()).toHaveText('0.09%');
    await expect(row.getByRole('cell').last()).toContainText('Better: 0.03%');
    const price = page.getByRole('row', { name: /Price/ });
    await expect(price.getByRole('cell').first()).toHaveText('$612.50');
    await expect(price.getByRole('cell').last()).toHaveText('$563.10');
    await expect(page.locator('[data-topic="stocks"]').getByRole('row', { name: /Sample Chips/ })).toHaveCount(2);
    await expect(page.locator('[data-topic="notes"]')).toContainText('Check the factsheet.');
    await page.screenshot({ path: `test-results/compare-${width}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('compares three for who may, opens a recent comparison again, and starts from an address', async ({ page }) => {
  const errors = collectScriptErrors(page);
  await stubBackends(page, [
    ...stubs,
    {
      url: /\/api\/us\/nasdaq\/symbols\?.*query=qqq.*type=ETF/i,
      body: [{ symbol: 'QQQ', name: 'Invesco QQQ', type: 'ETF', exchange: null }],
    },
    { url: /\/api\/etfs\/us\/analysis\?.*symbol=QQQ/, body: saved('0.20%') },
    { url: /\/accounts\/features/, body: [{ key: 'compare-more', label: 'Compare 3 or 4', isEnabled: true }] },
  ]);
  await page.goto('/compare?kind=etf&market=US&id=SPY&name=SPDR%20S%26P%20500');
  await expect(page.getByRole('region', { name: 'First ETF' })).toContainText('SPDR S&P 500');
  await page.getByRole('combobox', { name: 'Second ETF' }).fill('voo');
  await page.getByRole('option', { name: /VOO/ }).click();
  await page.getByRole('button', { name: 'Compare more' }).click();
  await page.getByRole('combobox', { name: 'Third ETF' }).fill('qqq');
  await page.getByRole('option', { name: /QQQ/ }).click();

  const row = page.getByRole('row', { name: /Expense Ratio/ });
  await expect(row.getByRole('cell')).toHaveText([/Best:\s+0\.09%/, /—/, /0\.20%/]);
  await page.screenshot({ path: 'test-results/compare-three.png', fullPage: true });

  await page.getByRole('button', { name: 'India', exact: true }).click();
  await page.getByRole('button', { name: 'SPY and VOO and QQQ' }).click();
  await expect(page.getByRole('region', { name: 'Third ETF' })).toContainText('Invesco QQQ');
  await page.getByRole('button', { name: 'Remove third' }).click();
  await expect(page.getByRole('region', { name: 'Third ETF' })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 900 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

for (const market of ['US', 'India'] as const) {
  test(`a stock without an analysis is compared from its popup and its minimized window (${market})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    const item = (id: number, symbol: string, name: string) => ({ id, symbol, name, isFavorite: false });
    const items = [item(1, 'ONE', 'Sample One')];
    const list = { id: 1, name: 'Core', market, currency: market === 'US' ? 'USD' : 'INR', userId: 7, isFavorite: false, items };
    await stubBackends(page, [
      { url: new RegExp(`/api/v1/watchlists\\?.*market=${market}`, 'i'), body: [list] },
      { url: /watchlist-column-preferences/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
      { url: /\/api\/stocks\/(us|india)\/analysis/, body: { analyses: [], pending: [], failures: [], providers } },
    ]);
    await page.goto(`/watchlists/${market.toLowerCase()}`);
    await page.getByRole('button', { name: 'AI analysis of Sample One' }).click();
    const popup = page.getByRole('dialog');
    await expect(popup.getByRole('link', { name: /Compare with/ })).toBeVisible();
    await page.screenshot({ path: `test-results/compare-from-popup-${market}.png` });
    // The Compare page opens beside it; the popup, and later the minimized window, stay as they are.
    const compare = async () => {
      const opened = page.waitForEvent('popup');
      await page
        .getByRole('dialog')
        .getByRole('link', { name: /Compare with/ })
        .click();
      const tab = await opened;
      await expect(tab).toHaveURL(new RegExp(`/compare\\?kind=stock&market=${market}&id=ONE`));
      await tab.close();
      await expect(page.getByRole('dialog')).toBeVisible();
    };
    await compare();
    await popup.getByRole('button', { name: 'Minimize AI analysis' }).click();
    await page
      .getByRole('region', { name: 'Minimized AI analyses' })
      .getByRole('button', { name: /^Sample One/ })
      .click();
    await compare();
    expect(errors).toEqual([]);
  });
}
