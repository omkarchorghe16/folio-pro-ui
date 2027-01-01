import { expect, test } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

/** The calculators on the Portfolio page: worked out in the browser, in the chosen currency. */
for (const width of [1280, 390]) {
  test(`calculates a plan at ${width}px`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, []);
    await page.goto('/portfolio?tab=calculators');
    const card = page.getByRole('region', { name: 'Calculators' });
    await card.getByRole('button', { name: 'US', exact: true }).click();
    await card.getByRole('button', { name: 'One-time investment' }).click();
    await card.getByLabel('Amount').fill('1000');
    await card.getByLabel('Return a year').fill('10');
    await card.getByLabel('Years').fill('2');
    await expect(card.getByRole('status')).toContainText('$1,210');
    await card.getByRole('button', { name: 'Monthly investment (SIP)' }).click();
    await page.screenshot({ path: `test-results/calculators-${width}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}
