import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

function inDays(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

const holding = {
  id: 1,
  userId: 7,
  country: 'US',
  currency: 'USD',
  symbol: 'CHIP',
  name: 'Chip Maker Inc',
  assetType: 'STOCK',
  quantity: 2,
  averageCost: 10,
};

const STUBS: Stub[] = [
  { url: /\/stock-holdings\/US$/, body: [holding] },
  {
    url: /\/api\/market\/us\/dates$/,
    method: 'POST',
    body: {
      rows: [
        {
          symbol: 'CHIP',
          isKnown: true,
          dates: [
            { kind: 'RESULTS', date: inDays(1), detail: null, isExpected: false },
            { kind: 'EX_DIVIDEND', date: inDays(40), detail: null, isExpected: true },
          ],
        },
      ],
      refreshing: [],
    },
  },
];

for (const width of [1280, 390]) {
  test(`the dates of the holdings show in the bell, on both pages and in the table (${width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, STUBS);
    await page.goto('/dashboard');

    const card = page.getByRole('region', { name: 'Coming dates' });
    await expect(card.getByText('CHIP · Results')).toBeVisible();
    await expect(card.getByText('Tomorrow')).toBeVisible();
    await expect(card.getByText('· expected')).toBeVisible();

    await page.getByRole('button', { name: 'Dates of your holdings, 1 new' }).click();
    const menu = page.getByRole('group', { name: 'Dates of your holdings' });
    await expect(menu.getByText('CHIP · Results')).toBeVisible();
    const box = await menu.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    await page.screenshot({ path: `test-results/dates-${width}.png` });
    await menu.getByRole('link', { name: 'See all coming dates' }).click();
    await expect(page.getByRole('button', { name: 'Dates of your holdings', exact: true })).toBeVisible();

    await page.goto('/portfolio?tab=us-holdings');
    await expect(page.getByText('Results tomorrow')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
