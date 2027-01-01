import { expect, test } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

test('keeps each India holding on one line, links it, and estimates an ETF with AI', async ({ page }) => {
  const errors = collectScriptErrors(page);
  const base = { userId: 7, country: 'India', currency: 'INR', averageCost: 1234.5, quantity: 1000, sector: 'Financial Services' };
  const names = ['Sample Power and Infrastructure Finance Corporation Limited', 'Sample Bank Limited', 'Sample Consumer Products Limited'];
  const holdings: Record<string, unknown>[] = names.map((name, place) => ({
    ...base,
    id: place + 1,
    symbol: ['SAMPLEPOWER', 'BANK', 'CONSUMER'][place],
    name,
    assetType: 'STOCK',
  }));
  holdings.push({ ...base, id: 9, symbol: 'NEWETF', name: 'Sample New Companies ETF', assetType: 'ETF', sector: null });
  await stubBackends(page, [
    {
      url: /\/api\/market\/india$/,
      method: 'POST',
      body: {
        rows: holdings.map(({ symbol }) => ({
          symbol,
          price: { value: 2345.6, source: 'Test', asOf: '2026-12-30T10:00:00Z' },
          changePercentage: { value: -1.25, source: 'Test' },
          marketCap: { value: 2e12, source: 'Test' },
        })),
        refreshing: [],
      },
    },
  ]);
  await page.route(/\/stock-holdings\/India$/, (route) => route.fulfill({ json: holdings }));
  await page.route(/\/api\/etfs\/india\/splits\/analysis$/, (route) => {
    expect(route.request().postDataJSON()).toEqual({ etfs: [{ symbol: 'NEWETF', name: 'Sample New Companies ETF' }] });
    return route.fulfill({
      json: {
        rows: [
          {
            symbol: 'NEWETF',
            source: 'SPLIT',
            provider: 'GEMINI',
            generatedAt: new Date().toISOString(),
            sizes: [
              { name: 'MID', percent: 60 },
              { name: 'SMALL', percent: 40 },
            ],
            sectors: [{ name: 'Healthcare', percent: 100 }],
          },
        ],
      },
    });
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/portfolio?tab=india-holdings');
  const table = page.getByRole('region', { name: 'India stocks and ETFs table' });
  const row = table.getByRole('row', { name: /SAMPLEPOWER/ });
  await expect(row).toContainText('2,346');
  await expect(row.getByRole('link').first()).toHaveAttribute('href', '/stock/india/SAMPLEPOWER');
  // One line of text and buttons, and on a usual screen no column out of sight.
  const heights = await table.locator('tbody tr').evaluateAll((rows) => rows.map((each) => each.getBoundingClientRect().height));
  heights.forEach((height) => expect(height).toBeLessThan(56));
  const hidden = await table.evaluate((wrap) => wrap.scrollWidth - wrap.clientWidth);
  expect(hidden).toBeLessThanOrEqual(0);
  const nameEnds = await row.locator('.company > div').evaluate((name) => name.getBoundingClientRect().right);
  const typeStarts = await row.getByRole('cell', { name: 'Stock', exact: true }).evaluate((cell) => cell.getBoundingClientRect().left);
  expect(nameEnds).toBeLessThanOrEqual(typeStarts);
  await page.screenshot({ path: 'test-results/india-table.png' });

  const bySize = page.getByRole('region', { name: 'By company size' });
  await expect(bySize).toContainText('No public report lists what these ETFs hold: NEWETF.');
  await bySize.getByRole('button', { name: 'Fetch AI' }).click();
  await expect(bySize.locator('summary')).toHaveText([/Large cap/, /Mid cap.*NEWETF/, /Small cap.*NEWETF/]);
  await expect(page.getByRole('region', { name: 'By sector' })).toContainText('Healthcare');
  await expect(bySize.getByRole('button', { name: 'Fetch AI' })).toBeDisabled();
  await page.screenshot({ path: 'test-results/india-estimate.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 800 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
