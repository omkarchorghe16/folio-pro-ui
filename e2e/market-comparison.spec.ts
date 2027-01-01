import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

/** A price for each of the last 105 weeks, growing by the same amount, with a small wave. */
function closes(first: number, growth: number, wave: number): { date: string; close: number }[] {
  return Array.from({ length: 105 }, (_, week) => ({
    date: new Date(Date.now() - (104 - week) * 7 * 86_400_000).toISOString().slice(0, 10),
    close: first + growth * week + wave * Math.sin(week / 3),
  }));
}

const holding = { id: 1, userId: 7, country: 'US', currency: 'USD', assetType: 'STOCK', quantity: 2, averageCost: 10 };
const STUBS: Stub[] = [
  {
    url: /\/stock-holdings\/US$/,
    body: [
      { ...holding, symbol: 'CHIP', name: 'Chip Maker Inc' },
      { ...holding, id: 2, symbol: 'BANK', name: 'Bank Inc' },
    ],
  },
  {
    url: /\/api\/market\/us$/,
    method: 'POST',
    body: { rows: ['CHIP', 'BANK'].map((symbol) => ({ symbol, price: { value: 150, source: 'FMP', asOf: null } })), refreshing: [] },
  },
  {
    url: /\/api\/market\/us\/history$/,
    method: 'POST',
    body: {
      rows: [
        { symbol: 'INDEX', closes: closes(100, 0.3, 1) },
        { symbol: 'CHIP', closes: closes(50, 0.9, 4) },
        { symbol: 'BANK', closes: closes(60, -0.05, 2) },
      ],
      refreshing: [],
    },
  },
];

for (const width of [1280, 390]) {
  test(`the holdings are compared with the index by period (${width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, STUBS);
    await page.goto('/portfolio?tab=performance');
    const card = page.getByRole('region', { name: 'Your holdings against the S&P 500' });
    await expect(card.getByText(/Your holdings did better than the S&P 500, by [\d.]+ percentage points/)).toBeVisible();
    await expect(card.getByText(/points ahead/)).toHaveCount(1);
    await expect(card.getByText(/points behind/)).toHaveCount(1);
    await card.getByRole('button', { name: '3 months' }).click();
    await expect(card.getByText('over 3 months')).toBeVisible();
    await card.getByRole('button', { name: '1 year' }).click();
    await card.screenshot({ path: `test-results/market-${width}.png` });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}
