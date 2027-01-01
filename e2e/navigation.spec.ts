import { expect, test } from '@playwright/test';
import { stubBackends } from './support';

/** A click in the top or the right menu always opens its page, whatever the backends or a new version are doing. */

test('a page whose file is gone after a deploy is loaded anew instead of nothing happening', async ({ page }) => {
  await stubBackends(page, []);
  await page.goto('/dashboard');
  const link = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Crypto' });
  await expect(link).toBeVisible();
  // The deploy: the files this tab knows are gone until the address itself is asked for again.
  let isOldTab = true;
  let missing = 0;
  await page.route(/\/chunk-[^/]*\.js/, (route) => {
    missing += isOldTab ? 1 : 0;
    return isOldTab ? route.fulfill({ status: 404, body: '' }) : route.continue();
  });
  await page.route(/\/crypto$/, (route) => {
    isOldTab = false;
    return route.continue();
  });
  await link.click();
  await expect(page).toHaveURL(/\/crypto$/);
  await expect(page.locator('app-crypto')).toBeVisible();
  expect(missing).toBeGreaterThan(0);
});

test('a page that cannot be downloaded at all says so and can be tried again', async ({ page }) => {
  await stubBackends(page, []);
  await page.goto('/dashboard');
  const link = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Crypto' });
  await expect(link).toBeVisible();
  let isDown = true;
  await page.route(/\/chunk-[^/]*\.js|\/index\.html/, (route) => (isDown ? route.abort() : route.continue()));
  await link.click();
  const message = page.getByRole('alert').filter({ hasText: 'The page could not be opened' });
  await expect(message).toBeVisible();
  isDown = false;
  await message.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('app-crypto')).toBeVisible();
});

test('a slow accounts service does not hold up a click', async ({ page }) => {
  await stubBackends(page, []);
  await page.goto('/dashboard');
  const menu = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(menu.getByRole('link', { name: 'Crypto' })).toBeVisible();
  // From here on the list of page switches never answers, and the one in hand is old.
  await page.route(/\/api\/v1\/accounts\/features/, () => undefined);
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 90_000;
  });
  await menu.getByRole('link', { name: 'Crypto' }).click();
  await expect(page.locator('app-crypto')).toBeVisible({ timeout: 3_000 });
  await page.getByLabel('Tracking tools').getByRole('link', { name: 'Compare' }).click();
  await expect(page.locator('app-compare')).toBeVisible({ timeout: 3_000 });
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 480 },
  { width: 390, height: 844 },
]) {
  test(`every menu entry opens its page (${size.width} by ${size.height})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubBackends(page, []);
    await page.goto('/dashboard');
    const menu = page.getByRole('navigation', { name: 'Main navigation' });
    const rail = page.getByLabel('Tracking tools');
    for (const [name, address] of [
      ['Portfolio', '/portfolio'],
      ['Crypto', '/crypto'],
      ['Dashboard', '/dashboard'],
    ]) {
      await menu.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${address}$`));
    }
    for (const [name, entry, address] of [
      ['Sectors', 'US Sectors', '/sectors/us'],
      ['ETFs', 'India ETFs', '/etfs/india'],
      ['Watchlists', 'US Watchlist', '/watchlists/us'],
    ]) {
      await menu.getByRole('button', { name }).click();
      await menu.getByRole('link', { name: entry }).click();
      await expect(page).toHaveURL(new RegExp(`${address}$`));
    }
    for (const [name, address] of [
      ['Compare', '/compare'],
      ['Notes', '/notes'],
      ['Settings', '/settings'],
      ['Dashboard', '/dashboard'],
    ]) {
      await rail.getByRole('link', { name }).click();
      await expect(page).toHaveURL(new RegExp(`${address}$`));
    }
  });
}
