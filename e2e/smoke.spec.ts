import { expect, Page, test } from '@playwright/test';

/**
 * Smoke test: every screen opens inside the app shell without a script error while the backends answer with empty
 * data. It proves the build starts, routing works and no page breaks on missing data; it does not check numbers.
 */
const SCREENS: { route: string; name: string }[] = [
  { route: '/dashboard', name: 'Dashboard' },
  { route: '/portfolio', name: 'Portfolio' },
  { route: '/watchlists/us', name: 'US watchlist' },
  { route: '/watchlists/india', name: 'India watchlist' },
  { route: '/sectors', name: 'Sectors' },
  { route: '/ipo', name: 'IPO Screen' },
  { route: '/etfs', name: 'ETFs' },
  { route: '/crypto', name: 'Crypto' },
  { route: '/mutual-funds', name: 'Mutual Funds' },
  { route: '/stocks', name: 'Stock screener' },
  { route: '/admin', name: 'Admin' },
  { route: '/profile', name: 'Profile' },
  { route: '/settings', name: 'Settings' },
];

/** Empty but correctly shaped answers for the calls whose page reads fields from an object; every other call gets []. */
const SHAPED_ANSWERS: { url: RegExp; body: unknown }[] = [
  { url: /\/portfolio-entries\/\w+\/summary/, body: { userId: 1, country: 'US', currency: 'USD', totals: null, assets: [], history: [] } },
  { url: /\/mutual-fund-preferences/, body: { favoriteFunds: [], favoriteCategories: [], categoryOrder: [], fundOrders: {} } },
  { url: /\/api\/mutual-funds\/groups/, body: { groups: [], fundCount: 0, dataAsOf: null } },
  { url: /\/api\/mutual-funds\/funds(\?|$)/, body: { funds: [], page: 0, size: 0, total: 0 } },
];

/** Answers every backend call (any host) with an empty answer, so nothing needs a running service. */
async function stubBackends(page: Page): Promise<void> {
  await page.route(/\/(api|v3|actuator)\//, (route) => {
    const request = route.request();
    const shaped = request.method() === 'GET' ? SHAPED_ANSWERS.find((answer) => answer.url.test(request.url())) : undefined;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(shaped ? shaped.body : request.method() === 'GET' ? [] : {}),
    });
  });
}

/** Script errors and Angular's logged errors (it reports template and subscriber errors with console.error). */
function collectScriptErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`${page.url()}: ${message.text().split('\n')[0]}`);
    }
  });
  return errors;
}

test.describe('smoke', () => {
  test.beforeEach(async ({ page }) => stubBackends(page));

  test('the sign-in page opens', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.goto('/login');
    await expect(page.locator('form')).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const screen of SCREENS) {
    test(`${screen.name} opens in the app shell`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.goto(screen.route);
      await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
      await expect(page.locator('main.main-panel')).not.toBeEmpty();
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    });
  }

  test('an unknown address goes to the sign-in page', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page).toHaveURL(/\/login$/);
  });
});
