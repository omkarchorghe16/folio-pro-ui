import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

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
  { route: '/compare', name: 'Compare' },
  { route: '/notes', name: 'Notes' },
  { route: '/stocks', name: 'Stock screener' },
  { route: '/profile', name: 'Profile' },
  { route: '/settings', name: 'Settings' },
  { route: '/about', name: 'About' },
  { route: '/disclaimer', name: 'Disclaimer' },
  { route: '/privacy', name: 'Privacy policy' },
  { route: '/terms', name: 'Terms of use' },
];

test.describe('smoke', () => {
  test.beforeEach(async ({ page }) => stubBackends(page));

  /** The beforeEach above signs a person in; a later init script ends that session before the page loads. */
  const signOut = (page: Page) => page.addInitScript(() => sessionStorage.removeItem('folio-session'));

  test('the sign-in page opens', async ({ page }) => {
    await signOut(page);
    const errors = collectScriptErrors(page);
    await page.goto('/login');
    await expect(page.locator('form')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the registration page opens with its lists', async ({ page }) => {
    await stubBackends(page, [], { signedIn: false });
    const errors = collectScriptErrors(page);
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Software' })).toBeVisible();
    await page.waitForLoadState('networkidle');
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
    await signOut(page);
    await page.goto('/no-such-page');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('an unknown address opens the dashboard for a signed-in person', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
