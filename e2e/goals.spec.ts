import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

const holding = { id: 1, userId: 7, country: 'US', currency: 'USD', assetType: 'STOCK', quantity: 10, averageCost: 100 };
const nextYears = `${new Date().getFullYear() + 3}-06-15`;
const goal = { country: 'US', targetAmount: 3000, targetDate: nextYears };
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
    url: /\/users\/7\/goals$/,
    body: [
      { ...goal, id: 1, name: 'House', links: [{ kind: 'HOLDING', reference: 'CHIP' }] },
      { ...goal, id: 2, name: 'Car', links: [] },
    ],
  },
];

for (const width of [1280, 390]) {
  test(`goals show their progress and take holdings that are free (${width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, STUBS);
    await page.goto('/portfolio?tab=goals');

    const house = page.getByRole('article', { name: 'House' });
    await expect(house.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    await expect(house.getByText('$1,500 to go.')).toBeVisible();
    await page.screenshot({ path: `test-results/goals-${width}.png` });

    await page.getByRole('button', { name: 'Add goal' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a goal' });
    await dialog.getByRole('button', { name: 'Save goal' }).click();
    await expect(dialog.getByText('Enter a name, such as House.')).toBeVisible();
    await dialog.getByLabel('Name').fill('Trip');
    await dialog.getByLabel('Amount you need').fill('5,000');
    await dialog.getByLabel('By when').fill(nextYears);
    await expect(dialog.getByRole('checkbox', { name: /CHIP.*counts for House/ })).toBeDisabled();
    await dialog.getByRole('checkbox', { name: /BANK/ }).check();
    await page.screenshot({ path: `test-results/goal-dialog-${width}.png` });
    const saved = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/goals'));
    await dialog.getByRole('button', { name: 'Save goal' }).click();
    expect((await saved).postDataJSON()).toEqual({
      country: 'US',
      name: 'Trip',
      targetAmount: 5000,
      targetDate: nextYears,
      links: [{ kind: 'HOLDING', reference: 'BANK' }],
    });
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });
}
