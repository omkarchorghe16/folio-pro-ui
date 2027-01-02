import { expect, test } from '@playwright/test';
import { PROFILE_ANSWER, SIGN_IN_ANSWER, Stub, collectScriptErrors, stubBackends } from './support';

/**
 * Flows: the main paths clicked through in a real browser, with every backend call answered by the test. Each flow
 * ends with "no script or console error". A new main path gets its own test here, and its stubs are the shapes the
 * real backend answers with.
 */

test.describe('flows', () => {
  test('the top navigation moves between the main screens', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page);
    await page.goto('/dashboard');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });

    for (const [menu, link, path] of [
      ['Sectors', 'US Sectors', /\/sectors\/us$/],
      ['Sectors', 'India Sectors', /\/sectors\/india$/],
      ['ETFs', 'US ETFs', /\/etfs\/us$/],
      ['ETFs', 'India ETFs', /\/etfs\/india$/],
      [null, 'Mutual Funds', /\/mutual-funds$/],
      ['Watchlists', 'US Watchlist', /\/watchlists\/us$/],
      ['Watchlists', 'India Watchlist', /\/watchlists\/india$/],
      [null, 'Dashboard', /\/dashboard$/],
    ] as const) {
      if (menu) {
        await nav.getByRole('button', { name: new RegExp(menu) }).click();
      }
      await nav.getByRole('link', { name: link, exact: true }).click();
      await expect(page).toHaveURL(path);
      if (menu) {
        await expect(nav.getByRole('button', { name: new RegExp(menu) })).toHaveClass(/active/);
      } else {
        await expect(nav.getByRole('link', { name: link, exact: true })).toHaveClass(/active/);
      }
    }
    // The menu closes after a choice, and Escape closes it too.
    await nav.getByRole('button', { name: /Watchlists/ }).click();
    await expect(nav.getByRole('link', { name: 'US Watchlist' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(nav.getByRole('link', { name: 'US Watchlist' })).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test("searching a ticker and picking it opens that stock's page", async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [
      {
        url: /\/api\/us\/nasdaq\/symbols\?.*query=aapl/i,
        body: [{ symbol: 'AAPL', name: 'Apple Inc. - Common Stock', type: 'EQUITY', exchange: 'NASDAQ' }],
      },
    ]);
    await page.goto('/dashboard');

    await page.getByRole('combobox', { name: 'Search stocks' }).fill('aapl');
    const match = page.getByRole('option', { name: /AAPL/ });
    await expect(match).toBeVisible();
    await match.click();

    await expect(page).toHaveURL(/\/stock\/us\/AAPL$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('AAPL');
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('a watchlist shows its stocks and the other market starts empty', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const usLists: Stub = {
      url: /\/api\/v1\/watchlists\?.*market=US/,
      body: [
        {
          id: 1,
          name: 'Tech leaders',
          market: 'US',
          currency: 'USD',
          userId: 1,
          isFavorite: true,
          items: [
            { id: 11, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false },
            { id: 12, symbol: 'MSFT', name: 'Microsoft Corporation', isFavorite: false },
          ],
        },
      ],
    };
    const usPrices: Stub = {
      url: /\/api\/market\/us$/,
      method: 'POST',
      body: { rows: [{ symbol: 'AAPL', price: { value: 190.5, source: 'FMP', asOf: null } }], refreshing: [] },
    };
    await stubBackends(page, [usLists, usPrices]);
    await page.goto('/watchlists/us');

    await expect(page.getByText('Tech leaders').first()).toBeVisible();
    await expect(page.getByText('AAPL').first()).toBeVisible();
    await expect(page.getByText('MSFT').first()).toBeVisible();
    await expect(page.getByRole('row', { name: /AAPL/ })).toContainText('190.5');

    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('button', { name: /Watchlists/ })
      .click();
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'India Watchlist' }).click();
    await expect(page).toHaveURL(/\/watchlists\/india$/);
    await expect(page.getByText('AAPL')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('watchlist actions refresh the page without another click: star a stock, remove a stock, reorder and save the columns', async ({
    page,
  }) => {
    const errors = collectScriptErrors(page);
    const usLists: Stub = {
      url: /\/api\/v1\/watchlists\?.*market=US/,
      body: [
        {
          id: 1,
          name: 'Tech leaders',
          market: 'US',
          currency: 'USD',
          userId: 1,
          isFavorite: false,
          items: [
            { id: 11, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false },
            { id: 12, symbol: 'MSFT', name: 'Microsoft Corporation', isFavorite: false },
          ],
        },
      ],
    };
    await stubBackends(page, [usLists]);
    await page.goto('/watchlists/us');
    await expect(page.getByRole('row', { name: /MSFT/ })).toBeVisible();

    // A star is shown at once and stays after the server answers.
    const starred = page.waitForRequest((request) => request.method() === 'PUT' && /favorite-symbols\/AAPL/.test(request.url()));
    await page.getByRole('button', { name: 'Add AAPL to favorites' }).click();
    await starred;
    await expect(page.getByRole('button', { name: 'Remove AAPL from favorites' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('status').filter({ hasText: 'AAPL added to favorites.' })).toBeVisible();

    // The app's own popup asks first; Cancel keeps the stock. Once confirmed, it leaves the table when the server answers.
    const removed = page.waitForRequest((request) => request.method() === 'DELETE' && /items\/MSFT/.test(request.url()));
    let deletes = 0;
    page.on('request', (request) => (deletes += request.method() === 'DELETE' ? 1 : 0));
    const confirm = page.getByRole('dialog', { name: 'Delete MSFT?' });
    await page.getByRole('button', { name: 'Remove MSFT from Tech leaders' }).click();
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove MSFT from Tech leaders' })).toBeFocused();
    await expect(page.getByRole('row', { name: /MSFT/ })).toBeVisible();
    expect(deletes).toBe(0);

    await page.getByRole('button', { name: 'Remove MSFT from Tech leaders' }).click();
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await removed;
    await expect(page.getByRole('row', { name: /MSFT/ })).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'MSFT removed from Tech leaders.' })).toBeVisible();

    // The column editor: the arrow key moves a column, Save closes the popup and the page says so.
    await page.getByRole('button', { name: 'Edit columns' }).click();
    const editor = page.getByRole('dialog', { name: 'Edit columns' });
    const order = editor.locator('.column-order-row > span');
    await expect(order).not.toHaveCount(0);
    const before = await order.allTextContents();
    await editor.getByRole('button', { name: /^Move .*, position 1 of/ }).press('ArrowDown');
    await expect.poll(() => order.allTextContents()).toEqual([before[1], before[0], ...before.slice(2)]);
    const saved = page.waitForRequest((request) => request.method() === 'PUT' && /column/i.test(request.url()));
    await editor.getByRole('button', { name: 'Save columns' }).click();
    await saved;
    await expect(editor).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: /columns saved/i })).toBeVisible();

    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('Admin: a prompt is edited in the popup, saved, and the popup closes', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = collectScriptErrors(page);
    const summary = (key: string, title: string) => ({ key, title, description: title, saved: false, updatedAt: null });
    const detail = {
      ...summary('etf-analysis', 'ETF analysis prompt'),
      content: 'Analyse {{symbol}}',
      placeholders: ['{{symbol}}'],
      groqCharacterLimit: 2500,
    };
    await stubBackends(
      page,
      [
        {
          url: /\/api\/prompts$/,
          body: [
            summary('stock-analysis', 'Stock analysis prompt'),
            summary('etf-analysis', 'ETF analysis prompt'),
            summary('mf-fund-analysis', 'Mutual fund analysis prompt'),
            summary('crypto-analysis', 'Crypto analysis prompt'),
          ],
        },
        { url: /\/api\/prompts\/etf-analysis$/, body: detail },
        { url: /\/api\/prompts\/etf-analysis$/, method: 'PUT', body: { ...detail, saved: true, content: 'Study {{symbol}}' } },
      ],
      { role: 'ADMIN' },
    );
    await page.goto('/admin');

    // The prompts are grouped by asset type.
    for (const group of ['Stocks', 'ETFs', 'Mutual funds', 'Crypto']) {
      await expect(page.getByRole('heading', { name: group, exact: true })).toBeVisible();
    }

    await page.getByRole('button', { name: 'Edit ETF analysis prompt' }).click();
    const popup = page.getByRole('dialog');
    const text = popup.getByRole('textbox', { name: 'Prompt' });
    await expect(text).toHaveValue('Analyse {{symbol}}');
    await popup.getByRole('button', { name: 'Copy the prompt' }).click();
    await expect(popup.getByText('Copied', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Analyse {{symbol}}');
    await page.screenshot({ path: 'test-results/prompt-popup.png' });
    await text.fill('Study {{symbol}}');

    // Escape on unsaved changes asks in a second popup; Escape there closes only that one and keeps the text.
    await page.keyboard.press('Escape');
    const discard = page.getByRole('dialog', { name: 'Discard your changes?' });
    await expect(discard.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.screenshot({ path: 'test-results/discard-popup.png' });
    await page.keyboard.press('Escape');
    await expect(discard).toHaveCount(0);
    await expect(text).toHaveValue('Study {{symbol}}');
    await expect(text).toBeFocused();

    const saved = page.waitForRequest((request) => request.method() === 'PUT' && /\/api\/prompts\/etf-analysis$/.test(request.url()));
    await popup.getByRole('button', { name: 'Save' }).click();
    expect((await saved).postDataJSON()).toEqual({ content: 'Study {{symbol}}' });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('Dashboard and Portfolio value stocks from holdings, and the eye button hides the amounts', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [
      {
        url: /\/portfolio-entries\/US\/summary/,
        body: {
          userId: 1,
          country: 'US',
          currency: 'USD',
          history: [],
          totals: { investedAmount: 900, currentValue: 800, profit: -100 },
          assets: [{ assetType: 'STOCKS', name: 'Stocks', investedAmount: 900, currentValue: 800, profit: -100, subAssets: [] }],
        },
      },
      {
        url: /\/stock-holdings\/US$/,
        body: [
          {
            id: 1,
            userId: 1,
            country: 'US',
            currency: 'USD',
            symbol: 'AAPL',
            name: 'Apple Inc.',
            assetType: 'STOCK',
            quantity: 10,
            averageCost: 100,
          },
        ],
      },
      {
        url: /\/api\/market\/us$/,
        method: 'POST',
        body: { rows: [{ symbol: 'AAPL', price: { value: 150, source: 'FMP', asOf: null } }], refreshing: [] },
      },
    ]);

    for (const route of ['/dashboard', '/portfolio']) {
      await page.goto(route);
      const main = page.locator('.page-shell');
      await expect(main.getByText('$1,500').first()).toBeVisible();

      const eye = page.getByRole('button', { name: 'Hide amounts' });
      await expect(eye).toHaveAttribute('aria-pressed', 'false');
      await eye.click();
      await expect(main.getByText('••••').first()).toBeVisible();
      // The calculators (a tab of the Portfolio page) show what follows from typed numbers, not the person's money.
      const calculated = await page.locator('app-calculators').getByText(/\$\d/).count();
      await expect(main.getByText(/\$\d/)).toHaveCount(calculated);
      await eye.click();
      await expect(main.getByText('$1,500').first()).toBeVisible();
    }
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('Dashboard and Portfolio use the live value of the funds still held, or the typed amount if chosen', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const fund = { userId: 1, planType: 'DIRECT', schemeCode: '100001', fundName: 'Sample One Fund' };
    let manualAssetTypes: string[] = [];
    await stubBackends(page, [
      {
        url: /\/portfolio-entries\/India\/summary/,
        body: {
          userId: 1,
          country: 'India',
          currency: 'INR',
          history: [],
          totals: { investedAmount: 90000, currentValue: 95000, profit: 5000 },
          assets: [
            { assetType: 'MUTUAL_FUNDS', name: 'Mutual funds', investedAmount: 90000, currentValue: 95000, profit: 5000, subAssets: [] },
          ],
        },
      },
      { url: /\/mutual-fund-purchases$/, body: [{ ...fund, id: 1, purchaseDate: '2024-12-24', amount: 20000, units: 1000 }] },
      { url: /\/mutual-fund-sales$/, body: [{ ...fund, id: 1, saleDate: '2026-06-24', units: 400, amount: 9000 }] },
      {
        url: /\/api\/mutual-funds\/funds\/100001$/,
        body: {
          schemeCode: '100001',
          name: 'Sample One Fund',
          category: { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap' },
          nav: 25,
          navDate: '2026-12-24',
          plans: [],
          sectorAllocation: [],
          holdings: [],
        },
      },
    ]);
    await page.route(/\/portfolio-value-sources\/India(\/MUTUAL_FUNDS)?$/, (route) => {
      if (route.request().method() === 'PUT') {
        manualAssetTypes = (route.request().postDataJSON() as { manual: boolean }).manual ? ['MUTUAL_FUNDS'] : [];
      }
      return route.fulfill({ json: { userId: 1, country: 'India', manualAssetTypes } });
    });

    // 600 units are left: they cost 12,000 and are worth 15,000.
    await page.goto('/dashboard');
    const summary = page.getByRole('region', { name: 'India portfolio summary' });
    await expect(summary).toContainText(/₹15,000.*₹12,000.*\+₹3,000/);
    await expect(summary).toContainText('Mutual funds from your holdings');
    await page.screenshot({ path: 'test-results/dashboard-funds.png', fullPage: true });

    await page.goto('/portfolio');
    const table = page.getByRole('region', { name: 'India portfolio table' });
    await expect(table.getByRole('row', { name: /Mutual funds/ })).toContainText(/your amount ₹95,000.*₹12,000.*₹15,000.*\+25\.00%/s);
    await page.screenshot({ path: 'test-results/portfolio-funds.png' });
    await table.getByRole('button', { name: 'Use my amount for India Mutual funds' }).click();
    await expect(table.getByRole('row', { name: /Mutual funds/ })).toContainText(/holdings ₹15,000.*₹90,000.*₹95,000/s);
    await table.getByRole('button', { name: 'Use holdings for India Mutual funds' }).click();
    await expect(table.getByRole('row', { name: /Mutual funds/ })).toContainText('+25.00%');
    expect(errors).toEqual([]);
  });

  test('a stock link opened in a new tab keeps the person signed in (the tab takes the session from the first one)', async ({
    page,
    context,
  }) => {
    await stubBackends(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // A new tab starts with an empty sessionStorage, as a link with target="_blank" does.
    const other = await context.newPage();
    await stubBackends(other, [], { signedIn: false });
    await other.goto('/stock/us/AAPL');

    await expect(other).toHaveURL(/\/stock\/us\/AAPL$/);
    await expect(other.getByRole('heading', { level: 1 })).toContainText('AAPL');
    expect(await other.evaluate(() => JSON.parse(sessionStorage.getItem('folio-session') ?? '{}').refreshToken ?? null)).toBeNull();
  });

  test('a new tab with no signed-in tab open goes to the sign-in page', async ({ context }) => {
    const lonely = await context.newPage();
    await stubBackends(lonely, [], { signedIn: false });
    await lonely.goto('/stock/us/AAPL');
    await expect(lonely).toHaveURL(/\/login$/);
  });

  test("the + on a stock's page adds it to the picked watchlist", async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [
      {
        url: /\/api\/us\/nasdaq\/symbols\?.*query=aapl/i,
        body: [{ symbol: 'AAPL', name: 'Apple Inc. - Common Stock', type: 'EQUITY', exchange: 'NASDAQ' }],
      },
      {
        url: /\/api\/v1\/watchlists\?.*market=US/,
        body: [{ id: 1, name: 'Ideas', market: 'US', currency: 'USD', userId: 1, isFavorite: false, items: [] }],
      },
      {
        url: /\/api\/v1\/watchlists\/us\/1\/items/,
        method: 'POST',
        body: [{ id: 9, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false }],
      },
    ]);
    await page.goto('/stock/us/AAPL');

    await page.getByRole('heading', { level: 1 }).getByRole('button', { name: 'Add AAPL to a watchlist' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add AAPL to a watchlist' });
    await expect(dialog.getByLabel('Find a watchlist')).toBeFocused();
    await dialog.getByLabel('Find a watchlist').fill('ide');
    await expect(dialog.getByRole('checkbox')).toHaveCount(1);
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Tick at least one watchlist.');
    await dialog.getByRole('checkbox', { name: 'Ideas' }).check();
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    const saved = page.waitForRequest((request) => request.method() === 'POST' && /watchlists\/us\/1\/items/.test(request.url()));
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();

    expect((await saved).postDataJSON().items[0].symbol).toBe('AAPL');
    // The popup closes by itself once the stock is saved.
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.lists')).toContainText('Ideas');
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('a signed-out visitor is sent to sign in, then to the page they asked for, and after Sign out to the dashboard', async ({
    page,
  }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [], { signedIn: false });
    await page.goto('/portfolio');
    await expect(page).toHaveURL(/\/login$/);

    const signIn = async () => {
      await page.getByLabel('Email').fill('asha@example.com');
      await page.getByLabel('Password', { exact: true }).fill('Sunrise2026');
      await page.getByRole('button', { name: 'Sign in' }).click();
    };
    await signIn();
    await expect(page).toHaveURL(/\/portfolio$/);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await signIn();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    expect(errors).toEqual([]);
  });

  test("a wrong password shows the service's message and stays on the page", async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(
      page,
      [
        {
          url: /\/api\/v1\/auth\/login$/,
          method: 'POST',
          status: 401,
          body: { status: 401, detail: 'Email or password is not correct', details: {} },
        },
      ],
      { signedIn: false },
    );
    await page.goto('/login');

    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Password', { exact: true }).fill('wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText('Email or password is not correct');
    await expect(page).toHaveURL(/\/login$/);
    // The failed request is a normal answer, so the only console message is the browser's note about the 401.
    expect(errors.filter((error) => !error.includes('401'))).toEqual([]);
  });

  test('forgot password: the recovery code sets a new password and a new code is shown', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    await stubBackends(
      page,
      [{ url: /\/api\/v1\/auth\/reset-with-code$/, method: 'POST', status: 200, body: { recoveryCode: 'AAAA-BBBB-CCCC-DDDD' } }],
      { signedIn: false },
    );
    await page.route(/\/api\/v1\/auth\/reset-with-code$/, (route) => {
      sent.push(route.request().postDataJSON());
      return route.fallback();
    });
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);

    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Recovery code').fill('k7qd m2xp 9tbh 4wve');
    await page.getByLabel(/^New password/).fill('Moonrise2027');
    await page.getByLabel('Confirm new password').fill('Moonrise2027');
    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByRole('status').first()).toContainText('Your password was changed');
    await expect(page.getByText('AAAA-BBBB-CCCC-DDDD')).toBeVisible();
    const goOn = page.getByRole('button', { name: 'Go to sign in' });
    await expect(goOn).toBeDisabled();
    await page.getByLabel('I have saved my recovery code').check();
    await goOn.click();
    await expect(page).toHaveURL(/\/login$/);
    expect(sent).toEqual([{ email: 'asha@example.com', recoveryCode: 'k7qd m2xp 9tbh 4wve', newPassword: 'Moonrise2027' }]);
    expect(errors).toEqual([]);
  });

  test('forgot password: a wrong code marks the code field', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(
      page,
      [
        {
          url: /\/api\/v1\/auth\/reset-with-code$/,
          method: 'POST',
          status: 400,
          body: { status: 400, detail: 'x', details: { recoveryCode: 'The email or the recovery code is not correct' } },
        },
      ],
      { signedIn: false },
    );
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Recovery code').fill('AAAA-BBBB-CCCC-DDDD');
    await page.getByLabel(/^New password/).fill('Moonrise2027');
    await page.getByLabel('Confirm new password').fill('Moonrise2027');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('The email or the recovery code is not correct')).toBeVisible();
    await expect(page.getByLabel('Recovery code')).toHaveAttribute('aria-invalid', 'true');
    expect(errors.filter((error) => !error.includes('400'))).toEqual([]);
  });

  test('confirming a new email from the emailed link', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [{ url: /\/api\/v1\/auth\/confirm-email$/, method: 'POST', body: { email: 'new@example.com' } }], {
      signedIn: false,
    });
    await page.goto('/confirm-email?token=abc123');
    await expect(page.getByRole('status')).toContainText('new@example.com');
    expect(errors).toEqual([]);
  });

  test('registering: required answers are checked, then the account is created', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    await stubBackends(page, [], { signedIn: false });
    // Registered after the stubs, so it sees the request first and passes it on.
    await page.route(/\/api\/v1\/registration$/, (route) => {
      if (route.request().method() === 'POST') {
        sent.push(route.request().postDataJSON());
      }
      return route.fallback();
    });
    await page.goto('/login');
    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/register$/);

    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'This is required' }).first()).toBeVisible();
    expect(sent).toEqual([]);

    await page.getByLabel('First name').fill('Asha');
    await page.getByLabel('Last name').fill('Rao');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel(/^Password \*/).fill('Sunrise2026');
    await page.getByLabel('Confirm password').fill('Sunrise2026');
    await page.getByLabel('Date of birth').fill('1990-05-17');
    await page.getByLabel('Country').selectOption('US');
    await expect(page.getByLabel(/^State \*/)).toBeVisible();
    await page.getByLabel(/^State \*/).selectOption('CA');
    await page.getByRole('button', { name: 'Software', exact: true }).click();
    await page.getByRole('button', { name: 'Biotechnology' }).click();
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('heading', { name: 'You are registered' })).toBeVisible();
    // The recovery code is shown once; the person must say they saved it before going on.
    await expect(page.getByText('K7QD-M2XP-9TBH-4WVE')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go to sign in' })).toBeDisabled();
    await page.getByLabel('I have saved my recovery code').check();
    await expect(page.getByRole('button', { name: 'Go to sign in' })).toBeEnabled();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      firstName: 'Asha',
      email: 'asha@example.com',
      countryCode: 'US',
      stateCode: 'CA',
      industryIds: [11, 21],
      professionId: null,
      riskTolerance: null,
      annualIncome: null,
    });
    expect(errors).toEqual([]);
  });

  test('registering with an email that is taken marks the email field', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(
      page,
      [
        {
          url: /\/api\/v1\/registration$/,
          method: 'POST',
          status: 409,
          body: {
            status: 409,
            detail: 'An account with this email already exists',
            details: { email: 'An account with this email already exists' },
          },
        },
      ],
      { signedIn: false },
    );
    await page.goto('/register');
    await page.getByLabel('First name').fill('Asha');
    await page.getByLabel('Last name').fill('Rao');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel(/^Password \*/).fill('Sunrise2026');
    await page.getByLabel('Confirm password').fill('Sunrise2026');
    await page.getByLabel('Date of birth').fill('1990-05-17');
    await page.getByLabel('Country').selectOption('GB');
    await page.getByRole('button', { name: 'Software', exact: true }).click();
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('An account with this email already exists').first()).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(errors.filter((error) => !error.includes('409'))).toEqual([]);
  });

  test('Admin page: only the admin opens it, and the admin adds another admin', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const admin = {
      id: 1,
      username: 'admin',
      firstName: 'Admin',
      lastName: 'Account',
      email: 'admin@folio-pro.local',
      status: 'ACTIVE',
      createdAt: '2026-12-18T00:00:00Z',
    };
    const added = { ...admin, id: 2, username: 'ops.one', firstName: 'Ops', lastName: 'One', email: 'ops@example.com' };
    const sent: unknown[] = [];

    // A normal person is sent to the dashboard and has no Admin link.
    await stubBackends(page);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Admin/ })).toHaveCount(0);
    // The side menu keeps Dashboard, Portfolio, Sectors, Screener, Compare, Notes and Settings, each linking to its page, with no list shortcuts.
    const rail = page.getByRole('complementary', { name: 'Tracking tools' });
    await expect(rail.getByRole('link')).toHaveText([/Dashboard/, /Portfolio/, /Sectors/, /Screener/, /Compare/, /Notes/, /Settings/]);
    await expect(rail.getByRole('link', { name: /Screener/ })).toHaveAttribute('href', '/stocks');

    // The admin sees the page and the list, and adding one posts the form.
    await stubBackends(
      page,
      [
        { url: /\/api\/v1\/admin\/admins$/, body: [admin] },
        { url: /\/api\/v1\/admin\/admins$/, method: 'POST', status: 201, body: added },
      ],
      { role: 'ADMIN' },
    );
    await page.route(/\/api\/v1\/admin\/admins$/, (route) => {
      if (route.request().method() === 'POST') {
        sent.push(route.request().postDataJSON());
      }
      return route.fallback();
    });
    await page.goto('/admin');
    await expect(page.getByRole('link', { name: /Sign-in activity/ })).toHaveAttribute('href', '/admin/activity');
    await page.getByRole('link', { name: /Admin accounts/ }).click();
    await expect(page).toHaveURL(/\/admin\/admins$/);
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Admin' })).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Tracking tools' }).getByRole('link', { name: /Admin/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Admin accounts', level: 1 })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'admin@folio-pro.local' })).toBeVisible();

    await page.getByRole('button', { name: 'Add an admin' }).click();
    const popup = page.getByRole('dialog', { name: 'Add an admin' });
    await expect(popup.getByLabel(/Password/)).toHaveCount(0);
    await popup.getByRole('button', { name: /Add admin and send/ }).click();
    await expect(popup.getByText('Fill in every box marked * before saving.')).toBeVisible();
    await popup.getByLabel('Username').fill('ops.one');
    await popup.getByLabel('First name').fill('Ops');
    await popup.getByLabel('Last name').fill('One');
    await popup.getByLabel('Email').fill('ops@example.com');
    await popup.getByRole('button', { name: /Add admin and send/ }).click();

    await expect(popup).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'Added ops.one' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Admin' }).click();
    await page.getByRole('link', { name: /Sign-in activity/ }).click();
    await expect(page.getByRole('heading', { name: 'Sign-in activity', level: 1 })).toBeVisible();
    expect(sent).toEqual([{ username: 'ops.one', firstName: 'Ops', lastName: 'One', email: 'ops@example.com' }]);
    expect(errors).toEqual([]);
  });

  test('Settings page: picks a market and saves the choices', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const saved: unknown[] = [];
    await stubBackends(page, [
      {
        url: /\/api\/v1\/accounts\/features$/,
        body: [
          { key: 'dashboard', label: 'Dashboard', isEnabled: true },
          { key: 'sectors', label: 'Sectors', isEnabled: true },
        ],
      },
      {
        url: /\/api\/v1\/accounts\/me\/preferences$/,
        method: 'PUT',
        body: {
          startPage: 'sectors',
          defaultMarket: 'INDIA',
          hideAmounts: true,
          dateFormat: 'ISO',
          numberFormat: 'INDIAN',
          compactTables: true,
          aiProvider: 'GROQ',
          theme: 'LIGHT',
        },
      },
    ]);
    await page.route(/\/api\/v1\/accounts\/me\/preferences$/, (route) => {
      if (route.request().method() === 'PUT') {
        saved.push(route.request().postDataJSON());
      }
      return route.fallback();
    });
    await page.goto('/settings');
    await page
      .getByRole('group', { name: /Market to show first/ })
      .getByRole('button', { name: 'India' })
      .click();
    await page.getByLabel('Date format').selectOption('ISO');
    await page.getByLabel('Number format').selectOption('INDIAN');
    await page.getByRole('group', { name: 'Theme', exact: true }).getByRole('button', { name: 'Light' }).click();
    await page.getByLabel(/Compact tables/).check();
    await page.getByLabel(/Hide money amounts/).check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Saved.');
    expect(saved).toEqual([
      {
        startPage: null,
        defaultMarket: 'INDIA',
        hideAmounts: true,
        dateFormat: 'ISO',
        numberFormat: 'INDIAN',
        compactTables: true,
        aiProvider: 'GEMINI',
        theme: 'LIGHT',
      },
    ]);
    await expect(page.locator('body')).toHaveClass(/compact-tables/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('Theme: the top bar button switches between dark and light, saves it, and the next visit starts in it', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const saved: Array<{ theme: string }> = [];
    const answer = (theme: string) => ({
      defaultMarket: 'US',
      hideAmounts: false,
      dateFormat: 'DMY',
      numberFormat: 'AUTO',
      compactTables: false,
      aiProvider: 'GEMINI',
      theme,
    });
    await stubBackends(page, []);
    // Like the real service: a save is remembered and answered by the next load.
    await page.route(/\/api\/v1\/accounts\/me\/preferences$/, (route) => {
      if (route.request().method() === 'PUT') {
        saved.push(route.request().postDataJSON());
        return route.fulfill({ json: answer(saved[saved.length - 1].theme) });
      }
      return route.fulfill({ json: answer(saved.length ? saved[saved.length - 1].theme : 'DARK') });
    });
    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Switch to the light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(saved).toEqual([expect.objectContaining({ theme: 'LIGHT' })]);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Switch to the dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(errors).toEqual([]);
  });

  test('Profile page: shows the account, shows the first letter in the top bar, saves an edit, changes the password; no list of sign-ins', async ({
    page,
  }) => {
    const errors = collectScriptErrors(page);
    const saved: unknown[] = [];
    const passwords: unknown[] = [];
    await stubBackends(page, [
      { url: /\/api\/v1\/accounts\/me$/, method: 'PUT', body: { ...PROFILE_ANSWER, firstName: 'Meera' } },
      { url: /\/api\/v1\/accounts\/me\/password$/, method: 'POST', status: 204, body: null },
    ]);
    await page.route(/\/api\/v1\/accounts\/me(\/password)?$/, (route) => {
      const request = route.request();
      if (request.method() === 'PUT') {
        saved.push(request.postDataJSON());
      }
      if (request.method() === 'POST') {
        passwords.push(request.postDataJSON());
      }
      return route.fallback();
    });
    await page.goto('/profile');

    await expect(page.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();
    await expect(page.getByText('San Jose, California, United States')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Profile', exact: true })).toHaveText('A');
    await expect(page.getByText('This device')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Signed in|sign-ins/i })).toHaveCount(0);

    await page.getByRole('button', { name: 'Edit profile' }).click();
    await page.getByLabel('First name').fill('Meera');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your profile was saved.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Profile', exact: true })).toHaveText('M');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ firstName: 'Meera', lastName: 'Rao', countryCode: 'US', stateCode: 'CA' });

    await page.getByLabel('Current password').fill('Sunrise2026');
    await page.getByLabel('New password', { exact: true }).fill('Moonrise2027');
    await page.getByLabel('Confirm new password').fill('Moonrise2027');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Your password was changed')).toBeVisible();
    expect(passwords).toEqual([{ currentPassword: 'Sunrise2026', newPassword: 'Moonrise2027' }]);
    expect(errors).toEqual([]);
  });

  test('a sign-in ended elsewhere sends the person to the Sign in page', async ({ page }) => {
    await stubBackends(page, [{ url: /\/api\/v1\/accounts\/me$/, status: 401, body: { detail: 'Sign in again' } }]);
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login\?reason=expired$/);
    await expect(page.getByText('Your session has ended. Sign in again to continue.')).toBeVisible();
  });

  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`a popup asks before the idle sign out (${size.width})`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.setViewportSize(size);
      await page.clock.install();
      await stubBackends(page);
      await page.goto('/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      await page.clock.fastForward('28:10');
      const popup = page.getByRole('dialog', { name: 'Do you want to continue?' });
      await expect(popup.getByRole('timer')).toHaveText(/^1:[0-5]\d$/);
      await expect(popup.getByRole('button', { name: 'Continue' })).toBeFocused();
      await page.screenshot({ path: `test-results/idle-popup-${size.width}.png` });
      await popup.getByRole('button', { name: 'Continue' }).click();
      await expect(popup).toHaveCount(0);

      await page.clock.fastForward('05:00');
      await expect(page).toHaveURL(/\/dashboard$/);
      await page.clock.fastForward('23:30');
      await expect(popup).toBeVisible();
      await page.clock.fastForward('02:00');
      await expect(page).toHaveURL(/\/login\?reason=idle$/);
      await expect(popup).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  for (const [accountId, next] of [
    [7, /\/portfolio\?tab=allocation$/],
    [8, /\/dashboard$/],
  ] as const) {
    test(`signing in after the idle sign out opens ${accountId === 7 ? 'the page of before' : 'the start page for another person'}`, async ({
      page,
    }) => {
      await page.clock.install();
      await stubBackends(page, [{ url: /\/auth\/login$/, method: 'POST', body: { ...SIGN_IN_ANSWER, accountId } }], { signedIn: false });
      await page.goto('/login');
      const signIn = async () => {
        await page.getByLabel('Email').fill('asha@example.com');
        await page.getByLabel('Password', { exact: true }).fill('Sunrise2026');
        await page.getByRole('button', { name: 'Sign in' }).click();
      };
      await page.evaluate(() => {
        const session = { accessToken: 'a', refreshToken: 'r', role: 'USER', accountId: 7, expiresAt: Date.now() + 9e6 };
        sessionStorage.setItem('folio-session', JSON.stringify(session));
        sessionStorage.setItem('folio-last-account', '7');
      });
      await page.goto('/portfolio?tab=allocation');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.clock.fastForward('31:00');
      await expect(page).toHaveURL(/\/login\?reason=idle$/);
      await signIn();
      await expect(page).toHaveURL(next);
    });
  }

  test('Sign out in the idle popup signs out', async ({ page }) => {
    await page.clock.install();
    await stubBackends(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.clock.fastForward('28:10');
    await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  for (const role of ['USER', 'ADMIN'] as const) {
    test(`signing out in one tab takes the pages of the other tabs to Sign in (${role})`, async ({ page, context }) => {
      await stubBackends(page, [], { role });
      await page.goto('/sectors/us');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const other = await context.newPage();
      await stubBackends(other, [], { role });
      await other.goto(role === 'ADMIN' ? '/admin' : '/dashboard');

      await other.getByRole('button', { name: 'Sign out' }).click();
      await expect(other).toHaveURL(/\/login$/);
      await expect(page).toHaveURL(/\/login\?reason=expired$/);
      await expect(page.getByText('Your session has ended. Sign in again to continue.')).toBeVisible();
    });

    test(`an address opened with an expired session goes to Sign in and says why (${role})`, async ({ page }) => {
      await stubBackends(page, [{ url: /\/auth\/refresh$/, method: 'POST', status: 401, body: { detail: 'Sign in again' } }], { role });
      await page.addInitScript(() => {
        const session = JSON.parse(sessionStorage.getItem('folio-session')!);
        sessionStorage.setItem('folio-session', JSON.stringify({ ...session, expiresAt: Date.now() - 1 }));
      });
      await page.goto(role === 'ADMIN' ? '/admin/users' : '/etfs/us');
      await expect(page).toHaveURL(/\/login\?reason=expired$/);
    });
  }

  test('a normal user cannot add sectors, industries or ETF types or import ETFs, and an admin can', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page);
    await page.goto('/sectors');
    await expect(page.getByLabel('Filter sectors')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add sector' })).toHaveCount(0);
    await page.goto('/etfs');
    await expect(page.getByLabel('Filter ETFs')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import CSV' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add ETF type' })).toHaveCount(0);

    await stubBackends(page, [], { role: 'ADMIN' });
    await page.goto('/sectors');
    await expect(page.getByRole('button', { name: 'Add sector' })).toBeVisible();
    await page.goto('/etfs');
    await expect(page.getByRole('button', { name: 'Import CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add ETF type' })).toBeVisible();
    expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
  });

  test('a market the admin switched off for the role is hidden on the page and the page opens on the other one', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const features = [
      { key: 'dashboard', label: 'Dashboard', isEnabled: true },
      { key: 'ipo', label: 'IPO', isEnabled: true, usEnabled: false, indiaEnabled: true, markets: ['US', 'INDIA'] },
      { key: 'etfs', label: 'ETFs', isEnabled: true, usEnabled: true, indiaEnabled: true, markets: ['US', 'INDIA'] },
    ];
    await stubBackends(page, [{ url: /\/api\/v1\/accounts\/features$/, body: features }]);
    await page.goto('/ipo');
    await expect(page.getByRole('heading', { name: 'IPO Screen' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Country' })).toHaveCount(0);
    await expect(page.getByRole('tablist', { name: 'India IPO status' })).toBeVisible();
    // ETFs have both markets on: the bare address opens one of them and the menu offers both.
    await page.goto('/etfs');
    await expect(page).toHaveURL(/\/etfs\/(us|india)$/);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /ETFs/ }).click();
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: /ETFs$/ })).toHaveCount(2);
    expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
  });

  test('a market of Sectors switched off for the role is closed: the address and the menu go to the other one', async ({ page }) => {
    const features = [
      { key: 'dashboard', label: 'Dashboard', isEnabled: true },
      { key: 'sectors', label: 'Sectors', isEnabled: true, usEnabled: false, indiaEnabled: true, markets: ['US', 'INDIA'] },
    ];
    await stubBackends(page, [{ url: /\/api\/v1\/accounts\/features$/, body: features }]);
    for (const address of ['/sectors', '/sectors/us']) {
      await page.goto(address);
      await expect(page).toHaveURL(/\/sectors\/india$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('India');
    }
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link', { name: 'India Sectors', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'US Sectors' })).toHaveCount(0);
  });

  test('the market last used on Sectors is what the bare address opens next', async ({ page }) => {
    await stubBackends(page);
    await page.goto('/sectors/india');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('India');
    await page.goto('/dashboard');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Dashboard', exact: true }).click();
    await page.evaluate(() => history.pushState({}, '', '/dashboard'));
    await page
      .getByRole('complementary', { name: 'Tracking tools' })
      .getByRole('link', { name: /Sectors/ })
      .click();
    await expect(page).toHaveURL(/\/sectors\/india$/);
  });

  test('pages the admin switched off are hidden from the menus and closed to a direct visit', async ({ page }) => {
    const features = [
      { key: 'dashboard', label: 'Dashboard', isEnabled: true },
      { key: 'ipo', label: 'IPO', isEnabled: true },
      { key: 'crypto', label: 'Crypto', isEnabled: false },
    ];
    await stubBackends(page, [{ url: /\/api\/v1\/accounts\/features$/, body: features }]);
    await page.goto('/crypto');
    await expect(page).toHaveURL(/\/dashboard$/);
    const menu = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(menu.getByRole('link', { name: 'IPO' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Crypto' })).toHaveCount(0);
  });

  test('the admin chooses page access per role, and the side menu has Admin, Alerts, Logs, then Sign out', async ({ page }) => {
    const features = [
      { key: 'ipo', label: 'IPO', isEnabled: true },
      { key: 'crypto', label: 'Crypto', isEnabled: true },
    ];
    const matrix = (user: boolean) => [
      { key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true } },
      { key: 'crypto', label: 'Crypto', access: { ADMIN: true, USER: user } },
    ];
    const sent: unknown[] = [];
    await stubBackends(
      page,
      [
        { url: /\/api\/v1\/accounts\/features$/, body: features },
        { url: /\/api\/v1\/admin\/features\?platform=\w+$/, body: matrix(true) },
        { url: /\/api\/v1\/admin\/features\?platform=\w+$/, method: 'PUT', body: matrix(false) },
      ],
      { role: 'ADMIN' },
    );
    await page.route(/\/api\/v1\/admin\/features\?platform=\w+$/, (route) => {
      if (route.request().method() !== 'PUT') {
        return route.fallback();
      }
      sent.push([new URL(route.request().url()).searchParams.get('platform'), route.request().postDataJSON()]);
      return route.fallback();
    });
    await page.goto('/admin');
    await page.getByRole('link', { name: /Page and website access/ }).click();
    await expect(page).toHaveURL(/\/admin\/access$/);
    await page.getByRole('checkbox', { name: 'Crypto for Users' }).uncheck();
    expect(sent).toEqual([]);
    await expect(page.getByRole('status')).toHaveText('1 unsaved change');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved 1 change.');
    await expect(page.getByRole('checkbox', { name: 'Crypto for Users' })).not.toBeChecked();
    const change = { changes: [{ key: 'crypto', role: 'USER', isEnabled: false }] };
    expect(sent).toEqual([['WEB', change]]);

    // The iOS app has its own switches, for users only.
    await page.getByRole('button', { name: 'iOS', exact: true }).click();
    await expect(page.getByRole('checkbox', { name: 'Crypto for Admins' })).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Crypto for Users' }).uncheck();
    await expect(page.getByRole('button', { name: 'iOS (1 unsaved)' })).toBeVisible();
    await page.screenshot({ path: 'test-results/access-ios.png' });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/access-ios-phone.png', fullPage: true });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved 1 change.');
    expect(sent).toEqual([
      ['WEB', change],
      ['IOS', change],
    ]);

    const rail = page.getByRole('complementary', { name: 'Tracking tools' });
    await expect(rail.getByRole('link').nth(-3)).toHaveText(/Admin/);
    await expect(rail.getByRole('link').nth(-2)).toHaveText(/Alerts/);
    await expect(rail.getByRole('link').last()).toHaveText(/Logs/);
    await rail.getByRole('link', { name: /Logs/ }).click();
    await expect(page).toHaveURL(/\/admin\/logs$/);
    await expect(page.getByRole('heading', { name: 'Logs and monitoring', level: 1 })).toBeVisible();
    await expect(rail.getByRole('button').last()).toHaveAccessibleName('Sign out');
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toHaveCount(0);
    await rail.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('architecture page', () => {
  test('the Architecture page shows the diagram inside the app, the to-do lists and the endpoints not called', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.goto('/admin');
    await page.getByRole('link', { name: /Architecture diagram/ }).click();
    await expect(page).toHaveURL(/\/admin\/architecture$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Architecture' })).toBeVisible();
    const diagram = page.frameLocator('iframe[title="Architecture diagram"]');
    await expect(diagram.getByRole('heading', { name: '1. System overview' })).toBeVisible();
    await expect(diagram.locator('svg').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Web app: pending work' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'iOS app: pending work' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'API endpoints this web app does not call' })).toBeVisible();
    // Back returns to the Admin page: the page is part of the app, not a separate file.
    await page.goBack();
    await expect(page).toHaveURL(/\/admin$/);
    expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
  });
});

test.describe('metrics page', () => {
  test('the admin gets a QR code that opens the iPhone app', async ({ page }) => {
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.goto('/admin');
    await page.getByRole('link', { name: /iPhone app/ }).click();
    await expect(page.getByRole('img', { name: 'QR code that opens the Folio Pro app' })).toBeVisible();
  });

  test('the Metrics page opens from Admin, lists the objectives and goes back', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route(/\/api\/v1\/admin\/system\/ai/, (route) =>
      route.fulfill({
        json: {
          checkedAt: '2026-12-22T10:00:00Z',
          range: '24h',
          prometheusAvailable: true,
          totals: { requests: 30, successRatio: 0.9, medianSeconds: 12, p95Seconds: 70, fallbacks: 2, modelFallbacks: null },
          providers: [
            { provider: 'GEMINI', requests: 30, successRatio: 0.9, rateLimited: 1, medianSeconds: 12, p95Seconds: 70, waitP95Seconds: 2 },
          ],
          kinds: [{ type: 'sector', analyses: 12, answeredRatio: 1, p95Seconds: 90 }],
        },
      }),
    );
    await page.goto('/admin');
    await page.getByRole('link', { name: /^Metrics/ }).click();
    await expect(page).toHaveURL(/\/admin\/metrics$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Metrics' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'AI analysis', exact: true })).toBeVisible();
    await expect(page.getByText('Median request time').first()).toBeVisible();
    await expect(page.getByRole('rowheader', { name: 'Sector' })).toBeVisible();
    await expect(page.locator('iframe[title="Median request time"]')).toHaveAttribute('src', /\/d-solo\/folio-ai\/.*panelId=2/);
    await page.getByRole('button', { name: '30 days' }).click();
    await expect(page.locator('iframe[title="Median request time"]')).toHaveAttribute('src', /from=now-30d/);
    await expect(page.getByRole('cell', { name: '99.5%' })).toBeVisible();
    await expect(page.getByText('Not measured yet').first()).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/admin$/);
    expect(errors).toEqual([]);
  });
});

test.describe('AI providers page', () => {
  test('an admin switches a provider off; Claude is marked as paid and off', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const saved: unknown[] = [];
    const list = (groq: boolean) => [
      { provider: 'GEMINI', name: 'Gemini', paid: false, enabled: true, configured: true },
      { provider: 'GROQ', name: 'Groq', paid: false, enabled: groq, configured: true },
      { provider: 'CLAUDE', name: 'Claude', paid: true, enabled: false, configured: true },
    ];
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route(/\/api\/ai\/providers\/switches(\/GROQ)?$/, (route) => {
      if (route.request().method() !== 'PUT') {
        return route.fulfill({ json: list(true) });
      }
      saved.push(route.request().postDataJSON());
      return route.fulfill({ json: list(false) });
    });
    await page.route(/\/api\/ai\/providers\/usage$/, (route) => {
      const lastRequestAt = '2026-01-05T18:00:00Z';
      return route.fulfill({
        json: {
          dayStartedAt: '2026-01-05T08:00:00Z',
          resetsAt: '2026-01-06T08:00:00Z',
          providers: [
            {
              provider: 'GEMINI',
              appRequests: 12,
              appLimit: 50,
              models: [
                {
                  model: 'gemini-3.6-flash',
                  requests: 20,
                  refused: 2,
                  dailyLimit: 20,
                  remaining: 0,
                  limitReachedAt: lastRequestAt,
                  lastRequestAt,
                },
                { model: 'gemini-3.5-flash-lite', requests: 4, refused: 0, lastRequestAt },
              ],
            },
            {
              provider: 'GROQ',
              appRequests: 3,
              appLimit: 50,
              models: [{ model: 'openai/gpt-oss-120b', requests: 3, refused: 0, dailyLimit: 1000, remaining: 880, lastRequestAt }],
            },
          ],
        },
      });
    });
    await page.goto('/admin');
    const card = page.getByRole('link', { name: /^AI providers/ });
    await expect(card).toContainText('Daily limit exceeded: gemini-3.6-flash');
    await card.screenshot({ path: 'test-results/ai-limit-card.png' });
    await card.click();
    await expect(page).toHaveURL(/\/admin\/ai-providers$/);
    await expect(page.getByRole('heading', { level: 1, name: 'AI providers' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /^Claude/ })).not.toBeChecked();
    await expect(page.getByText('costs money for every analysis')).toHaveCount(0);
    await expect(page.getByText('120 of 1,000 used')).toBeVisible();
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/ai-usage-${theme}.png`, fullPage: true });
    }
    await page.getByRole('checkbox', { name: /^Groq/ }).uncheck();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    expect(saved).toEqual([{ enabled: false }]);
    await page.goBack();
    await expect(page).toHaveURL(/\/admin$/);
    expect(errors).toEqual([]);
  });
});

test.describe('raw AI response', () => {
  test('an admin opens what the provider returned behind an analysis', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route(/\/api\/screener\/saved/, (route) =>
      route.fulfill({
        json: [
          {
            market: 'US',
            provider: 'GEMINI',
            model: 'gemini-x',
            generatedAt: '2026-12-25T10:00:00.123456Z',
            content: { summary: 'A short list', stocks: [], notes: '' },
          },
        ],
      }),
    );
    await page.route(/\/api\/ai\/raw\?/, (route) =>
      route.fulfill({
        json: { provider: 'GEMINI', generatedAt: 'x', parts: [{ part: 'ANSWER', model: 'gemini-x', text: '{"surprise":1}' }] },
      }),
    );
    await page.goto('/stocks');
    await page.getByRole('button', { name: 'Raw response' }).click();
    await expect(page.getByRole('dialog', { name: 'Raw response from Gemini' })).toContainText('"surprise": 1');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('buying from a watchlist', () => {
  const items = Array.from({ length: 40 }, (_, index) => ({
    id: index + 1,
    symbol: index === 0 ? 'AAPL' : `T${index}`,
    name: index === 0 ? 'Apple' : `Company ${index}`,
    isFavorite: false,
  }));
  const list = { id: 1, name: 'Core', market: 'US', currency: 'USD', userId: 7, isFavorite: false, items };

  test('the AI popup keeps its header and Fetch AI on top while a long analysis scrolls', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const content = {
      summary: 'Apple sells phones. '.repeat(60),
      business: 'Phones, computers and services. '.repeat(60),
      keyFacts: [],
      segments: [],
      performance: null,
      strengths: Array.from({ length: 30 }, (_, index) => `Strength ${index}`),
      weaknesses: [],
      drivers: [],
      risks: [],
      peers: [],
      valuation: null,
      outlook: null,
      verdict: null,
      notes: null,
    };
    const analyses = [{ provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content }];
    await stubBackends(page, [
      { url: /\/api\/v1\/watchlists\?.*market=US/, body: [list] },
      { url: /watchlist-column-preferences$/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
      { url: /AAPL.*analys|analys.*AAPL/, body: { market: 'US', symbol: 'AAPL', analyses, pending: [], failures: [], providers: [] } },
    ]);
    await page.goto('/watchlists/us');
    await page.getByRole('button', { name: 'AI analysis of Apple' }).click();

    const popup = page.getByRole('dialog');
    await expect(popup).toContainText('by Groq');
    const scroller = popup.locator('.ai-analysis-body');
    await scroller.evaluate((body) => (body.scrollTop = body.scrollHeight));
    await expect(popup.getByRole('button', { name: 'Fetch AI' })).toBeInViewport();
    const body = (await scroller.boundingBox())!;
    expect(Math.abs((await popup.locator('.detail-header').boundingBox())!.y - body.y)).toBeLessThan(2);
    await page.screenshot({ path: 'test-results/ai-popup.png' });
    expect(errors).toEqual([]);
  });

  for (const place of ['popup', 'stock page'] as const) {
    test(`Listen in the ${place} keeps the word being read in view and follows the reading order`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      // A voice that reports its words when the test asks for them.
      await page.addInitScript(() => {
        const voice = { spoken: null as SpeechSynthesisUtterance | null };
        Object.assign(window, { voice });
        class Utterance {
          constructor(readonly text: string) {}
        }
        Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
        Object.defineProperty(window, 'speechSynthesis', {
          value: { speak: (piece: SpeechSynthesisUtterance) => (voice.spoken = piece), cancel: () => (voice.spoken = null) },
        });
      });
      const columns = ['Name', 'Share', 'Growth', 'Margin', 'Region', 'Source', 'Period'];
      const part = (title: string) => ({
        title,
        text: 'A longer text that wraps over a few lines. '.repeat(12),
        bullets: [],
        columns,
        rows: Array.from({ length: 12 }, (_, row) => ({ cells: columns.map((column) => `${column} value ${row}`) })),
      });
      const content = {
        summary: 'Apple sells phones. '.repeat(40),
        business: null,
        keyFacts: [],
        segments: [],
        performance: null,
        strengths: Array.from({ length: 30 }, (_, index) => `Strength ${index}`),
        weaknesses: [],
        drivers: [],
        risks: [{ title: 'Tariffs', level: 'HIGH', detail: 'Costs rise.' }],
        peers: [],
        valuation: 'Fair.',
        outlook: null,
        verdict: null,
        notes: null,
        sections: [part('Business risks'), part('Products and services')],
      };
      const analyses = [{ provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content }];
      await stubBackends(page, [
        { url: /\/api\/v1\/watchlists\?.*market=US/, body: [list] },
        { url: /watchlist-column-preferences$/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
        {
          url: /\/api\/stocks\/us\/analysis/,
          body: { market: 'US', symbol: 'AAPL', analyses, pending: [], failures: [], providers: [] },
        },
      ]);
      await page.goto(place === 'popup' ? '/watchlists/us' : '/stock/us/AAPL');
      if (place === 'popup') {
        await page.getByRole('button', { name: 'AI analysis of Apple' }).click();
      }
      await expect(page.locator('.ai-cards h4')).toHaveText([
        'Summary',
        'Products and services',
        'Strengths',
        'Valuation',
        'Risks',
        'Business risks',
      ]);
      await page.getByRole('button', { name: 'Listen' }).click();

      const result = await page.evaluate(async () => {
        const voice = (window as unknown as { voice: { spoken: SpeechSynthesisUtterance | null } }).voice;
        const popupBody = document.querySelector('.ai-analysis-body');
        const hidden: string[] = [];
        const texts: string[] = [];
        const pageTop = window.scrollY;
        let words = 0;
        while (voice.spoken) {
          const piece = voice.spoken;
          texts.push(piece.text);
          for (const word of piece.text.matchAll(/\S+/g)) {
            piece.onboundary?.({ name: 'word', charIndex: word.index, charLength: word[0].length } as SpeechSynthesisEvent);
            const range = [...(CSS.highlights.get('narration-word') ?? [])][0] as Range | undefined;
            if (!range) {
              continue;
            }
            words++;
            const box = range.getBoundingClientRect();
            const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
            // What is really drawn at the word's place must be its own text, not a bar or the edge of a scrolling card.
            const drawn = document.elementFromPoint(middle.x, middle.y);
            if (!drawn || !(drawn.contains(range.startContainer) || range.startContainer.parentElement!.contains(drawn))) {
              hidden.push(`${piece.text.slice(0, 30)}: ${word[0]}`);
            }
          }
          voice.spoken = null;
          piece.onend?.({} as SpeechSynthesisEvent);
        }
        return { hidden: hidden.slice(0, 5), words, texts, movedBehind: !!popupBody && window.scrollY !== pageTop };
      });

      expect(result.words).toBeGreaterThan(500);
      expect(result.hidden).toEqual([]);
      expect(result.movedBehind).toBe(false);
      expect(result.texts.filter((text) => text.includes('Share: '))).toHaveLength(2);
      expect(errors).toEqual([]);
    });
  }

  test('Add stocks shows a stock that is already in the list as added, and adds another', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const match = (symbol: string, name: string, exchange = 'NSE') => ({
      symbol,
      name,
      type: 'EQUITY',
      series: 'SM',
      isin: null,
      exchange,
    });
    const items = [{ id: 1, symbol: 'TAC', name: 'TAC Infosec Limited', isFavorite: false }];
    await stubBackends(page, [
      { url: /\/api\/v1\/watchlists\?/, body: [{ ...list, market: 'India', items }] },
      { url: /\/api\/india\/nse\/symbols/, body: [match('TAC', 'TAC Infosec Limited'), match('TACENT', 'Tacent Projects Limited', 'BSE')] },
    ]);
    await page.goto('/watchlists/india');
    await page.getByRole('button', { name: /Add stocks/ }).click();
    const popup = page.getByRole('dialog', { name: 'Add stocks' });
    await popup.getByRole('textbox', { name: 'Stock name or ticker symbol' }).fill('tac');
    await expect(popup.getByText('Already in this watchlist')).toBeVisible();
    await expect(popup.getByRole('button', { name: /TAC Infosec/ })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/add-stocks.png' });
    await popup.getByRole('button', { name: /TACENT/ }).click();
    await expect(popup.getByRole('button', { name: 'Save 1 stock' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const market of ['US', 'India'] as const) {
    test(`the research links of the ${market} AI popup open in a new tab`, async ({ page, context }) => {
      const errors = collectScriptErrors(page);
      const state = { market, symbol: 'AAPL', analyses: [], pending: ['GROQ'], failures: [], providers: [] };
      await stubBackends(page, [
        { url: /\/api\/v1\/watchlists\?/, body: [{ ...list, market }] },
        { url: /watchlist-column-preferences$/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
        { url: /\/api\/stocks\/(us|india)\/analysis/, body: state },
      ]);
      await context.route(/tradingview\.com|screener\.in|finology\.in|google\.com|yahoo\.com|finviz\.com/, (route) =>
        route.fulfill({ contentType: 'text/html', body: 'Research site' }),
      );
      await page.goto(`/watchlists/${market.toLowerCase()}`);
      await page.getByRole('button', { name: 'AI analysis of Apple' }).click();

      const popup = page.getByRole('dialog');
      const openEveryLink = async () => {
        const links = popup.getByRole('link', { name: /^Open AAPL on .* in a new tab$/ });
        await expect(links).toHaveCount(market === 'US' ? 5 : 4);
        for (const link of await links.all()) {
          const opened = context.waitForEvent('page');
          await link.click();
          const tab = await opened;
          await expect(tab).toHaveURL((await link.getAttribute('href'))!);
          await tab.close();
        }
        await expect(popup).toBeVisible();
      };
      await openEveryLink();

      // The same links in the popup brought back from the dock.
      await popup.getByRole('button', { name: 'Minimize AI analysis' }).click();
      await page
        .getByRole('region', { name: 'Minimized AI analyses' })
        .getByRole('button', { name: /^Apple/ })
        .click();
      await openEveryLink();
      expect(errors).toEqual([]);
    });
  }

  test('a minimized analysis follows the person to another page and says when it is ready', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const content = { summary: 'Apple sells phones.', keyFacts: [], segments: [], strengths: [], weaknesses: [], drivers: [] };
    const analysis = { provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content };
    let written = false;
    const state = () => ({
      market: 'US',
      symbol: 'AAPL',
      analyses: written ? [{ ...analysis, content: { ...content, risks: [], peers: [] } }] : [],
      pending: written ? [] : ['GROQ'],
      failures: [],
      providers: [],
    });
    await stubBackends(page, [
      { url: /\/api\/v1\/watchlists\?.*market=US/, body: [list] },
      { url: /watchlist-column-preferences$/, body: { columns: [{ columnKey: 'description', displayOrder: 1 }] } },
    ]);
    await page.route(/\/api\/stocks\/us\/analysis/, (route) => route.fulfill({ json: state() }));
    await page.goto('/watchlists/us');
    await page.getByRole('button', { name: 'AI analysis of Apple' }).click();
    const popup = page.getByRole('dialog');
    await expect(popup).toContainText('The AI is writing the analysis');
    await popup.getByRole('button', { name: 'Minimize AI analysis' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('complementary', { name: 'Tracking tools' }).getByRole('link', { name: 'Notes' }).click();
    const tab = page.getByRole('region', { name: 'Minimized AI analyses' }).getByRole('button', { name: /^Apple/ });
    await expect(tab).toContainText('Writing…');
    written = true;
    await expect(tab).toContainText('Ready', { timeout: 15_000 });

    await tab.click();
    await expect(page.getByRole('dialog', { name: /Apple/ })).toContainText('Apple sells phones.');
    await page.screenshot({ path: 'test-results/ai-dock.png' });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Remove Apple' }).click();
    await expect(tab).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the header stays while rows scroll, and B opens a held stock with its numbers and updates it', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    const holding = { id: 5, userId: 7, country: 'US', currency: 'USD', symbol: 'AAPL', name: 'Apple', assetType: 'STOCK' };
    await stubBackends(page, [
      { url: /\/api\/v1\/watchlists\?.*market=US/, body: [list] },
      { url: /\/stock-holdings\/US$/, body: [{ ...holding, quantity: 10, averageCost: 150, sector: null }] },
    ]);
    await page.route(/\/stock-holdings\/US\/5$/, (route) => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: holding });
    });
    await page.goto('/watchlists/us');

    const table = page.getByRole('region', { name: 'Core stocks' });
    const header = table.locator('thead');
    await table.scrollIntoViewIfNeeded();
    const before = (await header.boundingBox())!.y;
    await table.evaluate((box) => (box.scrollTop = 600));
    expect((await header.boundingBox())!.y).toBeCloseTo(before, 0);
    // With the page scrolled to its end, the header is still below the top bar.
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    const bar = (await page.getByRole('banner').boundingBox())!;
    expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    await table.evaluate((box) => (box.scrollTop = 0));

    await page.getByRole('button', { name: 'Buy AAPL', exact: true }).click();
    const popup = page.getByRole('dialog', { name: 'Update AAPL in your portfolio' });
    await expect(popup).toContainText('You already hold 10 shares');
    await popup.getByLabel('Quantity (optional)').fill('12');
    await expect(popup).toContainText('Total investment: $1,800');
    await popup.getByRole('button', { name: 'Update portfolio' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'AAPL was updated in your US portfolio.' })).toBeVisible();
    expect(sent).toEqual([{ quantity: 12, averageCost: 150, sector: null }]);
    expect(errors).toEqual([]);
  });

  test('a stock that is not held is added with the number of shares', async ({ page }) => {
    const sent: unknown[] = [];
    await stubBackends(page, [{ url: /\/api\/v1\/watchlists\?.*market=US/, body: [list] }]);
    await page.route(/\/stock-holdings\/US$/, (route) => {
      if (route.request().method() !== 'POST') {
        return route.fulfill({ json: [] });
      }
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: {} });
    });
    await page.goto('/watchlists/us');
    await page.getByRole('button', { name: 'Buy AAPL', exact: true }).click();
    const popup = page.getByRole('dialog', { name: 'Add to portfolio' });
    await popup.getByLabel(/Average buy price/).fill('200');
    await popup.getByRole('button', { name: 'Add to portfolio' }).click();
    await expect(popup.getByText('Enter how many shares you are buying.')).toBeVisible();
    await popup.getByLabel('Number of shares').fill('3');
    await popup.getByRole('button', { name: 'Add to portfolio' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(sent).toEqual([{ symbol: 'AAPL', name: 'Apple', assetType: 'STOCK', quantity: 3, averageCost: 200, sector: null }]);
  });
});

test.describe('sign in and recovery without email', () => {
  test('registering needs only names, email, password and country', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    await stubBackends(page, [], { signedIn: false });
    await page.route(/\/api\/v1\/registration$/, (route) => {
      if (route.request().method() === 'POST') {
        sent.push(route.request().postDataJSON());
      }
      return route.fallback();
    });
    await page.goto('/register');
    await page.getByLabel('First name').fill('Asha');
    await page.getByLabel('Last name').fill('Rao');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel(/^Password \*/).fill('Sunrise2026');
    await page.getByLabel('Confirm password').fill('Sunrise2026');
    await page.getByLabel('Country').selectOption('GB');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'You are registered' })).toBeVisible();
    expect(sent[0]).toMatchObject({ dateOfBirth: null, industryIds: [], website: '' });
    expect(errors).toEqual([]);
  });

  test('registration closed by the admin shows a message instead of the form', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(
      page,
      [
        {
          url: /\/api\/v1\/site$/,
          body: {
            legalName: '',
            registration: '',
            phone: '',
            email: '',
            address: '',
            website: '',
            androidUrl: '',
            iosUrl: '',
            registrationOpen: false,
          },
        },
      ],
      { signedIn: false },
    );
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Registration is closed right now' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create account' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a person with a temporary password must choose their own before anything else opens', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    await stubBackends(
      page,
      [
        { url: /\/api\/v1\/auth\/login$/, method: 'POST', body: { ...SIGN_IN_ANSWER, mustChangePassword: true } },
        { url: /\/api\/v1\/accounts\/me\/password$/, method: 'POST', status: 204, body: null },
      ],
      { signedIn: false },
    );
    await page.route(/\/api\/v1\/accounts\/me\/password$/, (route) => {
      sent.push(route.request().postDataJSON());
      return route.fallback();
    });
    await page.goto('/login');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Abcdefgh23jk');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/set-password$/);

    // Another page does not open while the temporary password is still in use.
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/set-password$/);

    await page.getByLabel('Temporary password').fill('Abcdefgh23jk');
    await page.getByLabel('New password', { exact: true }).fill('Moonrise2027');
    await page.getByLabel('Confirm new password').fill('Moonrise2027');
    await page.getByRole('button', { name: 'Save my password' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect(sent).toEqual([{ currentPassword: 'Abcdefgh23jk', newPassword: 'Moonrise2027' }]);
    expect(errors).toEqual([]);
  });

  test('the admin unlocks a person and gives a temporary password from People and recovery', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const people = {
      accounts: [
        {
          id: 7,
          firstName: 'Asha',
          lastName: 'Rao',
          email: 'asha@example.com',
          countryCode: 'US',
          status: 'ACTIVE',
          createdAt: '2026-12-18T00:00:00Z',
          role: 'USER',
          locked: true,
          hasRecoveryCode: false,
          mustChangePassword: false,
        },
      ],
      page: 0,
      size: 20,
      total: 1,
    };
    await stubBackends(
      page,
      [
        { url: /\/api\/v1\/admin\/accounts(\?|$)/, body: people },
        { url: /\/api\/v1\/admin\/accounts\/7\/unlock$/, method: 'POST', body: { wasLocked: true } },
        { url: /\/api\/v1\/admin\/accounts\/7\/temporary-password$/, method: 'POST', body: { temporaryPassword: 'Abcdefgh23jk' } },
        { url: /\/api\/v1\/admin\/accounts\/7$/, method: 'DELETE', status: 204, body: '' },
      ],
      { role: 'ADMIN' },
    );
    await page.goto('/admin');
    await page.getByRole('link', { name: /People and recovery/ }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    await expect(page.getByText('asha@example.com')).toBeVisible();
    await expect(page.getByText('Locked', { exact: true })).toBeVisible();
    await expect(page.getByText('No recovery code')).toBeVisible();

    await page.getByRole('button', { name: 'Unlock asha@example.com' }).click();
    await expect(page.getByText('Unlocked asha@example.com')).toBeVisible();
    await expect(page.getByText('Locked', { exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Give asha@example.com a temporary password' }).click();
    await expect(page.getByText('signed out everywhere')).toBeVisible();
    await page.getByRole('button', { name: 'Give a temporary password' }).click();
    await expect(page.getByText('Abcdefgh23jk')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('Abcdefgh23jk')).toHaveCount(0);
    await expect(page.getByText('Temporary password waiting')).toBeVisible();

    await page.getByRole('button', { name: 'Delete the account of asha@example.com' }).click();
    await expect(page.getByText('Nothing is erased')).toBeVisible();
    await page.getByRole('button', { name: 'Delete the account', exact: true }).click();
    await expect(page.getByText('Deleted the account of asha@example.com')).toBeVisible();
    await expect(page.getByText('Deleted', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete the account of asha@example.com' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the profile makes a new recovery code with the password and changes the email at once', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [
      { url: /\/api\/v1\/accounts\/me\/recovery-code$/, method: 'POST', body: { recoveryCode: 'NEW1-CODE-2345-6789' } },
      { url: /\/api\/v1\/accounts\/me\/email$/, method: 'POST', body: { email: 'new@example.com' } },
    ]);
    await page.goto('/profile');
    const recovery = page.getByRole('region', { name: 'Recovery code' });
    await recovery.getByLabel('Your password').fill('Sunrise2026');
    await recovery.getByRole('button', { name: 'Make a new recovery code' }).click();
    await expect(page.getByText('NEW1-CODE-2345-6789')).toBeVisible();

    const email = page.getByRole('region', { name: 'Email' });
    await email.getByLabel('New email').fill('new@example.com');
    await email.getByLabel('Your password').fill('Sunrise2026');
    await email.getByRole('button', { name: 'Change email' }).click();
    await expect(page.getByText('Your email is now new@example.com')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('alerts', () => {
  const alert = {
    kind: 'ServiceDown',
    severity: 'critical',
    subject: 'folio-pro-api',
    title: 'folio-pro-api is down',
    advice: 'Open System status.',
    startedAt: '2026-12-26T09:00:00Z',
    endedAt: null,
    unread: true,
  };

  test('an admin sees new alerts on the bell, opens them and goes to the Alerts page', async ({ page }) => {
    const errors = collectScriptErrors(page);
    let seen = 0;
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route('**/api/v1/admin/alerts', (route) =>
      route.fulfill({ json: { checkedAt: '2026-12-26T10:00:00Z', available: true, unread: 1, lastBackup: null, alerts: [alert] } }),
    );
    await page.route('**/api/v1/admin/alerts/seen', (route) => {
      seen++;
      return route.fulfill({ status: 204 });
    });
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Alerts, 1 new' }).click();
    const menu = page.getByRole('group', { name: 'Alerts' });
    await expect(menu).toContainText('folio-pro-api is down');
    await expect(page.getByRole('button', { name: 'Alerts', exact: true })).toBeVisible();
    expect(seen).toBe(1);
    await menu.getByRole('link', { name: 'See all alerts' }).click();
    await expect(page).toHaveURL(/\/admin\/alerts$/);
    await expect(page.getByRole('heading', { name: /folio-pro-api is down/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a normal user has no bell and asks for no alerts', async ({ page }) => {
    let asked = 0;
    await stubBackends(page);
    page.on('request', (request) => (asked += request.url().includes('/admin/alerts') ? 1 : 0));
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: 'Profile' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Alerts/ })).toHaveCount(0);
    expect(asked).toBe(0);
  });
});

test.describe('system status page', () => {
  test('the System status page opens from Admin and shows which services are up or down', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route('**/api/v1/admin/system/status', (route) =>
      route.fulfill({
        json: {
          checkedAt: '2026-12-22T10:00:00Z',
          prometheusAvailable: true,
          services: [
            {
              service: 'folio-accounts-api',
              purpose: 'Sign in',
              status: 'UP',
              responseMillis: 12,
              metrics: {
                requestsPerSecond: 0.5,
                serverErrorRatio: 0,
                p95Millis: 40,
                heapUsedMegabytes: 120,
                heapMaxMegabytes: 512,
                databaseConnectionsActive: 1,
                databaseConnectionsMax: 5,
                uptimeSeconds: 7200,
              },
            },
            { service: 'folio-pro-api', purpose: 'Portfolio', status: 'DOWN', responseMillis: 2000, metrics: null },
            { service: 'folio-market-feed-svc', purpose: 'Market data', status: 'UP', responseMillis: 30, metrics: null },
          ],
          usage: {
            accountsByStatus: { ACTIVE: 3 },
            activeSessions: 2,
            signInsLast24Hours: 5,
            failedSignInsLast24Hours: 1,
            blockedSignInsLast24Hours: 0,
            registrationsLast24Hours: 0,
          },
        },
      }),
    );
    await page.goto('/admin');
    await page.getByRole('link', { name: /^System status/ }).click();
    await expect(page).toHaveURL(/\/admin\/status$/);
    await expect(page.getByRole('heading', { level: 1, name: 'System status' })).toBeVisible();
    await expect(page.getByText('1 of 3 services are down')).toBeVisible();
    await expect(page.getByRole('cell', { name: '120 of 512 MB' })).toBeVisible();
    await expect(page.getByText('sessions open now')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('notes', () => {
  test('speech is typed into a to-do list and saved, and a note can be copied', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = collectScriptErrors(page);
    const sent: unknown[] = [];
    // Stands in for the browser's speech recognition: the test says the words.
    await page.addInitScript(() => {
      class FakeRecognition {
        onresult?: (event: unknown) => void;
        onend?: () => void;
        start() {
          (window as unknown as Record<string, unknown>)['say'] = (transcript: string, isFinal: boolean) =>
            this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] });
        }
        stop() {
          this.onend?.();
        }
        abort() {}
      }
      Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
    });
    const say = (text: string, final: boolean) =>
      page.evaluate(([words, done]) => (window as unknown as { say(a: unknown, b: unknown): void }).say(words, done), [text, final]);
    await stubBackends(page);
    await page.route(/\/api\/v1\/notes(\/\d+)?$/, (route) => {
      const stored = { id: 1, kind: 'NOTE', title: 'Ideas', body: 'Look at gold ETFs', done: false, createdAt: '', updatedAt: '' };
      if (route.request().method() === 'GET') {
        return route.fulfill({ json: [stored] });
      }
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: { ...stored, ...route.request().postDataJSON(), id: 2 } });
    });
    await page.goto('/dashboard');
    await page.getByRole('complementary', { name: 'Tracking tools' }).getByRole('link', { name: 'Notes' }).click();

    const notes = page.getByRole('region', { name: 'Notes', exact: true });
    const lists = page.getByRole('region', { name: 'To-do lists' });
    await expect(notes.getByLabel('Title of note 1')).toHaveValue('Ideas');
    const [left, right] = [(await notes.boundingBox())!, (await lists.boundingBox())!];
    expect(left.y).toBeCloseTo(right.y, 0);
    expect(left.width).toBeCloseTo(right.width, 0);

    await lists.getByLabel('Title of to-do list 1').fill('Today');
    const record = lists.getByRole('button', { name: 'Record to-do list 1' });
    await record.click();
    await say('call the', false);
    await expect(lists.getByRole('textbox', { name: 'Text of to-do list 1' })).toHaveValue('call the');
    await say('Call the bank', true);
    await say('Pay rent', true);
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: 'test-results/notes.png' });
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => sent.at(-1)).toEqual({ kind: 'TODO', title: 'Today', body: 'Call the bank\nPay rent', done: false });
    await lists.getByRole('checkbox', { name: 'Completed: to-do list 1' }).check();
    await expect.poll(() => sent.at(-1)).toMatchObject({ title: 'Today', done: true });

    await notes.getByRole('button', { name: 'Copy note 1' }).click();
    await expect(notes.getByText('Copied')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Ideas\nLook at gold ETFs');
    await page.setViewportSize({ width: 600, height: 900 });
    await page.screenshot({ path: 'test-results/notes-narrow.png' });
    expect(errors).toEqual([]);
  });
});

test.describe('portfolio', () => {
  test('stocks and ETFs are split by company size, and a theme ETF takes the size the person picks', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const holding = (id: number, symbol: string, assetType: string, quantity: number) => ({
      id,
      userId: 7,
      country: 'US',
      currency: 'USD',
      symbol,
      name: symbol,
      assetType,
      quantity,
      averageCost: 10,
      sector: 'Technology',
    });
    await stubBackends(page, [
      {
        url: /\/stock-holdings\/US$/,
        body: [
          holding(1, 'AAPL', 'STOCK', 50),
          holding(2, 'TINY', 'STOCK', 10),
          holding(3, 'MDY', 'ETF', 20),
          holding(4, 'THEME', 'ETF', 20),
        ],
      },
      {
        url: /\/api\/v1\/etf-catalog\/us\?/i,
        body: {
          market: 'US',
          categories: [{ id: 1, kind: 'TYPE', name: 'Mid Cap', sortOrder: 1, etfIds: [9], favorite: false }],
          etfs: [{ id: 9, symbol: 'MDY', favorite: false }],
        },
      },
    ]);
    await page.route(/\/api\/market\/us$/, (route) => {
      const value = (amount: number) => ({ value: amount, source: 'FMP' });
      return route.fulfill({
        json: {
          rows: [
            { symbol: 'AAPL', price: value(10), marketCap: value(3e12) },
            { symbol: 'TINY', price: value(10), marketCap: value(1e9) },
            { symbol: 'THEME', price: value(10), marketCap: value(1e8) },
          ],
          refreshing: [],
        },
      });
    });
    await page.goto('/portfolio?tab=allocation');

    const card = page.getByRole('region', { name: 'US by company size' });
    const line = (name: string) => card.locator('details').filter({ has: page.locator('summary', { hasText: name }) });
    await expect(line('Large cap').locator('summary')).toContainText('50.00%');
    await expect(line('Mid cap').locator('summary')).toContainText('20.00%');
    await expect(line('Small cap').locator('summary')).toContainText('10.00%');
    await expect(line('Size not set').locator('summary')).toContainText('20.00%');

    await line('Size not set').locator('summary').click();
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/sizes.png' });
    await card.getByLabel('Size of THEME').selectOption('Small cap');
    await expect(line('Small cap').locator('summary')).toContainText('30.00%');
    await page.reload();
    await expect(line('Small cap').locator('summary')).toContainText('30.00%');
    await expect(line('Size not set')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'India by company size' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the check-up compares targets, limits, themes, gains, risk and growth, and hides amounts', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const holding = (id: number, symbol: string, sector: string, quantity: number, averageCost: number) => ({
      id,
      userId: 7,
      country: 'US',
      currency: 'USD',
      symbol,
      name: symbol,
      assetType: 'STOCK',
      quantity,
      averageCost,
      sector,
    });
    const point = (month: string, currentValue: number) => ({ month, investedAmount: 900, currentValue, profit: currentValue - 900 });
    await stubBackends(page, [
      {
        url: /\/portfolio-entries\/US\/summary/,
        body: { userId: 7, country: 'US', currency: 'USD', assets: [], history: [point('2026-01', 900), point('2026-02', 1000)] },
      },
      {
        url: /\/stock-holdings\/US$/,
        body: [
          holding(1, 'AAPL', 'Technology', 50, 8),
          holding(2, 'NVDA', 'Semiconductors', 30, 9),
          holding(3, 'JPM', 'Banks', 15, 12),
          holding(4, 'TINY', 'Banks', 5, 10),
        ],
      },
    ]);
    await page.route(/\/api\/market\/us$/, (route) => {
      const value = (amount: number) => ({ value: amount, source: 'FMP' });
      const row = (symbol: string, marketCap: number, beta: number) => ({
        symbol,
        price: value(10),
        marketCap: value(marketCap),
        beta: value(beta),
        week52Low: value(5),
        week52High: value(15),
      });
      return route.fulfill({
        json: { rows: [row('AAPL', 3e12, 1), row('NVDA', 4e12, 2), row('JPM', 6e11, 1), row('TINY', 1e9, 9.99)], refreshing: [] },
      });
    });
    await page.goto('/portfolio?tab=rebalance');
    const card = (name: string) => page.getByRole('region', { name, exact: true });

    const target = card('Target vs actual');
    await target.getByLabel('Large cap target %').fill('60');
    await target.getByLabel('Mid cap target %').fill('30');
    await target.getByLabel('Mid cap target %').press('Tab');
    await expect(target).toContainText('Trim about $350');
    await expect(target).toContainText('Add about $300');

    const check = card('Concentration check');
    await expect(check).toContainText('AAPL holding, 50.00%');
    await expect(check).toContainText('$400 above the limit');
    await check.getByLabel('Most in one holding %').fill('60');
    await check.getByLabel('Most in one holding %').press('Tab');
    await expect(check).not.toContainText('AAPL holding');

    await expect(card('Theme exposure')).toContainText('The technology themes together are 80.00%');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/rebalance-${theme}.png`, fullPage: true });
    }
    await page.getByRole('tab', { name: 'Performance & risk' }).click();
    await expect(card('Target vs actual')).toHaveCount(0);
    await expect(card('Portfolio map')).toContainText('AAPL: 50.00% of the value, +25.00%');
    await expect(card('Gain and loss by holding')).toContainText('+$100 (+25.00%)');
    await expect(card('Risk level')).toContainText('Beta 1.32');
    await expect(card('Risk level')).toContainText('no reliable beta: TINY');
    await expect(card('Growth over time')).toContainText('2 months saved so far');

    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/performance-${theme}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 800 });
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Performance & risk' })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: 'test-results/performance-phone.png' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.getByRole('button', { name: 'Hide amounts' }).click();
    await expect(card('Performance and risk').getByText(/\$\d/)).toHaveCount(0);
    await page.getByRole('tab', { name: 'Rebalance' }).click();
    await expect(target).toContainText('Trim about ••••');
    await expect(card('Rebalance').getByText(/\$\d/)).toHaveCount(0);

    await page.reload();
    await expect(target.getByLabel('Large cap target %')).toHaveValue('60');
    await page.getByRole('group', { name: 'Country to check' }).getByRole('button', { name: 'India' }).click();
    await expect(card('Rebalance')).toContainText('Add India stocks or ETFs');
    expect(errors).toEqual([]);
  });

  test('a fund has its website icons on its page and on Compare, without one that an admin switched off', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const fund = {
      schemeCode: '100001',
      name: 'Sample ELSS Tax Saver Direct Growth',
      slug: 'sample-elss-direct-growth',
      isin: 'INF000A01AA1',
    };
    const detail = {
      ...fund,
      amc: { code: 'S', name: 'Sample Mutual Fund', fundCount: 1 },
      category: { key: 'equity-elss', group: 'Equity', name: 'ELSS' },
      returns: {},
      risks: {},
      managers: [],
      plans: [],
      assetAllocation: [],
      sectorAllocation: [],
      holdings: [],
    };
    await stubBackends(page, [
      { url: /\/accounts\/features/, body: [{ key: 'link-fund-5paisa', label: '5paisa', isEnabled: false }] },
      { url: /\/api\/mutual-funds\/analysis/, body: { analyses: [], pending: [], failures: [], providers: [] } },
      { url: /\/api\/mutual-funds\/funds\/100001$/, body: detail },
    ]);
    const icons = page.locator('app-fund-research-links a');
    const addresses = [
      'https://groww.in/mutual-funds/sample-elss-direct-growth',
      'https://coin.zerodha.com/mf/fund/INF000A01AA1',
      'https://cleartax.in/mutual-funds/fund/sample-elss-direct-growth/INF000A01AA1',
    ];
    for (const address of [
      '/mutual-funds?fund=100001',
      `/compare?kind=fund&market=India&id=100001&name=${encodeURIComponent(fund.name)}`,
    ]) {
      await page.goto(address);
      await expect(icons).toHaveCount(3);
      expect(await icons.evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(addresses);
      await page.screenshot({ path: `test-results/fund-links-${address.slice(1, 8)}.png` });
    }
    expect(errors).toEqual([]);
  });

  test('an admin switches a website link off for users, below the page switches', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const sites: Record<string, string[]> = {
      us: ['yahoo-finance', 'tradingview', 'finviz', 'google-finance', 'google-images'],
      'india-stock': ['tradingview', 'screener', 'finology', 'google-images'],
      'us-etf': ['yahoo-finance', 'tradingview', 'finviz', 'google-finance', 'google-images'],
      'india-etf': ['tradingview', 'screener', 'etf-screen', 'zerodha', 'google-images'],
      fund: ['groww', 'zerodha', '5paisa', 'cleartax'],
      ipo: ['us-google', 'india-google'],
    };
    let isOn = true;
    const matrix = () => [
      { key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true } },
      ...Object.entries(sites).flatMap(([group, ids]) =>
        ids.map((id) => ({
          key: `link-${group}-${id}`,
          label: id,
          access: { ADMIN: true, USER: id !== 'groww' || isOn },
        })),
      ),
    ];
    await stubBackends(page, [], { role: 'ADMIN' });
    await page.route(/\/api\/v1\/admin\/features/, (route) => {
      if (route.request().method() === 'PUT') {
        expect(route.request().postDataJSON()).toEqual({ changes: [{ key: 'link-fund-groww', role: 'USER', isEnabled: false }] });
        isOn = false;
      }
      return route.fulfill({ json: matrix() });
    });
    await page.goto('/admin/links');
    const groww = page.getByRole('group', { name: 'Mutual funds, Groww for Users' });
    // The page's old address leads to its new place.
    await expect(page).toHaveURL(/\/admin\/access$/);
    await groww.getByRole('button', { name: 'Off' }).click();
    await expect(page.getByRole('status')).toHaveText('1 unsaved change');
    await page.screenshot({ path: 'test-results/admin-links-unsaved.png', fullPage: true });
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved 1 change.');
    await expect(groww.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: 'test-results/admin-links.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await groww.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/admin-links-390.png' });
    expect(errors).toEqual([]);
  });

  test('a mutual fund is bought on its page, then tracked and split on the portfolio page', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const fund = {
      schemeCode: '100001',
      name: 'Sample Large Cap Fund Direct Growth',
      amcCode: 'SAMPLE',
      amcName: 'Sample Mutual Fund',
      categoryKey: 'equity-large-cap',
      categoryName: 'Large Cap',
      groupName: 'Equity',
      nav: 25,
      navDate: '2026-12-24',
    };
    const purchases: Record<string, unknown>[] = [];
    await stubBackends(page, [
      { url: /\/api\/mutual-funds\/funds\?/, body: { funds: [fund], page: 0, size: 25, total: 1 } },
      { url: /\/api\/mutual-funds\/analysis/, body: { analyses: [], pending: [], failures: [], providers: [] } },
      {
        url: /\/api\/mutual-funds\/groups/,
        body: {
          groups: [
            {
              name: 'Equity',
              fundCount: 1,
              categories: [{ key: 'equity-large-cap', group: 'Equity', name: 'Large Cap', helperText: null, fundCount: 1, aumCrore: 1 }],
            },
          ],
          fundCount: 1,
          dataAsOf: '2026-12-24',
        },
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001$/,
        body: {
          ...fund,
          category: { key: 'equity-large-cap', group: 'Equity', name: 'Large Cap' },
          plans: [],
          sectorAllocation: [
            { name: 'Financial', percent: 60 },
            { name: 'Technology', percent: 35 },
          ],
          holdings: [{ companyName: 'Sample Bank Ltd', instrumentName: 'Equity', weightPercent: 70, companyMarketCapCrore: 200000 }],
        },
      },
    ]);
    await page.route(/\/mutual-fund-purchases(\/1)?$/, (route) => {
      if (route.request().method() === 'DELETE') {
        purchases.pop();
        return route.fulfill({ status: 204 });
      }
      if (route.request().method() === 'POST') {
        purchases.push({ id: purchases.length + 1, userId: 7, ...route.request().postDataJSON() });
        return route.fulfill({ status: 201, json: purchases.at(-1) });
      }
      return route.fulfill({ json: purchases });
    });

    await page.goto('/mutual-funds');
    await page.getByRole('button', { name: /Large Cap \(1\)/ }).click();
    await page.getByRole('button', { name: `Buy ${fund.name}` }).click();
    const popup = page.getByRole('dialog', { name: 'Add to portfolio' });
    await popup.getByLabel('Date of purchase').fill('2026-01-05');
    await popup.getByLabel(/Amount invested/).fill('10000');
    await popup.getByLabel(/Units allotted/).fill('500');
    await page.screenshot({ path: 'test-results/fund-buy.png' });
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'See your mutual funds' }).click();

    const panel = page.getByRole('region', { name: 'Your mutual funds' });
    await expect(panel).toContainText('₹12,500');
    await expect(panel).toContainText('+25.00%');
    await expect(page.getByRole('region', { name: 'By category' })).toContainText('Equity: Large Cap');
    await expect(page.getByRole('region', { name: 'By company size' })).toContainText('Large cap 70.00%');
    await expect(panel).toContainText('Valued with the latest NAV in the catalog, of 24 Dec 2026.');
    await expect(panel.getByRole('row', { name: /Sample Large Cap/ })).toContainText(/11 months\s*\+25\.00% so far/);
    await expect(page.getByRole('region', { name: 'By sector' })).toContainText('Financial');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/funds-${theme}.png`, fullPage: true });
    }

    await page.getByRole('tab', { name: 'All portfolios' }).click();
    const widget = page.getByRole('region', { name: 'Mutual funds', exact: true });
    await expect(widget).toContainText('₹12,500');
    await widget.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/funds-widget.png' });
    await page.getByRole('button', { name: 'Hide amounts' }).click();
    await expect(widget.getByText(/₹\d/)).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 800 });
    await widget.getByRole('button', { name: 'Open mutual funds' }).click();
    await page.screenshot({ path: 'test-results/funds-phone.png', fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await panel.getByRole('button', { name: `Remove ${fund.name}` }).click();
    const question = page.getByRole('dialog', { name: 'Delete this investment?' });
    await expect(question).toContainText('on 05 Jan 2026');
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(panel).toContainText('Nothing saved yet');
    expect(purchases).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('the figures of a fund stand in even rows, however many managers it has', async ({ page }) => {
    const fund = { schemeCode: '100001', name: 'Sample Flexi Cap Fund', nav: 25, navDate: '2026-12-24' };
    const category = { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap', helperText: null, fundCount: 1, aumCrore: 1 };
    await page.setViewportSize({ width: 1440, height: 1000 });
    await stubBackends(page, [
      { url: /\/api\/mutual-funds\/funds\?/, body: { funds: [fund], page: 0, size: 25, total: 1 } },
      { url: /\/api\/mutual-funds\/analysis/, body: { analyses: [], pending: [], failures: [], providers: [] } },
      {
        url: /\/api\/mutual-funds\/groups/,
        body: { groups: [{ name: 'Equity', fundCount: 1, categories: [category] }], fundCount: 1, dataAsOf: '2026-12-24' },
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001$/,
        body: {
          ...fund,
          category,
          availableForInvestment: true,
          detailSyncedAt: '2026-12-26T09:00:00Z',
          amc: { code: 'sample', name: 'Sample Mutual Fund', fundCount: 1 },
          returns: { return1y: 7.4, categoryReturn1y: 9.1, rank1y: 21, rankCount1y: 38 },
          exitLoad: 'Exit load of 2% if redeemed within 365 days and 1% if redeemed after 365 days but before 730 days.',
          managers: [1, 2, 3, 4, 5, 6, 7].map((number) => ({
            name: `Manager ${number}`,
            experience: 'Worked in fund research before. '.repeat(6),
          })),
          plans: [],
          holdings: [],
          sectorAllocation: [],
          assetAllocation: [],
        },
      },
    ]);
    // The fund's answer waits, so its loading outlines can be looked at.
    let answer = (): void => undefined;
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/api\/mutual-funds\/funds\/100001$/, async (route) => {
      await waiting;
      await route.fallback();
    });
    await page.goto('/mutual-funds');
    await page.getByRole('button', { name: /Flexi Cap \(1\)/ }).click();
    await page.locator('table').getByRole('button', { name: fund.name, exact: true }).click();

    await expect(page.getByText('Loading the fund…')).toBeVisible();
    const cards = page.locator('.mf-overview .card');
    await expect(cards).toHaveCount(6);
    const outline = (await cards.first().boundingBox())!;
    await page.screenshot({ path: 'test-results/fund-loading.png' });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/fund-loading-phone.png' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    answer();
    await expect(page.getByRole('heading', { name: fund.name, level: 2, exact: true })).toBeVisible();

    const box = async (heading: string) =>
      (await page
        .locator('.mf-overview .card')
        .filter({ has: page.getByRole('heading', { name: heading, exact: true }) })
        .boundingBox())!;
    const [returns, risk, costs, about, house, managers] = [
      await box('Returns'),
      await box('Risk'),
      await box('Costs and how to invest'),
      await box('About the fund'),
      await box('Fund house'),
      await box('Fund managers'),
    ];
    // The cards come where their outlines were.
    expect([returns.x, returns.width]).toEqual([outline.x, outline.width]);
    expect(Math.abs(returns.y - outline.y)).toBeLessThan(10);
    expect(Math.abs(returns.height - outline.height)).toBeLessThan(40);
    expect(risk.y).toBeCloseTo(returns.y, 0);
    expect(costs.y + costs.height).toBeCloseTo(returns.y + returns.height, 0);
    expect(house.y).toBeCloseTo(about.y, 0);
    expect(managers.width).toBeGreaterThan(returns.width * 1.9);
    // Every column of the returns is in view.
    const hidden = await page.getByRole('group', { name: 'Returns table' }).evaluate((table) => table.scrollWidth - table.clientWidth);
    expect(hidden).toBe(0);
  });

  test('a SIP goes on by itself, and opening the fund again shows it for a new monthly amount', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const fund = { schemeCode: '100001', name: 'Sample Flexi Cap Fund', nav: 25, navDate: '2026-12-24' };
    let sip: Record<string, unknown> | null = null;
    await stubBackends(page, [
      { url: /\/api\/mutual-funds\/funds\?/, body: { funds: [fund], page: 0, size: 25, total: 1 } },
      { url: /\/api\/mutual-funds\/analysis/, body: { analyses: [], pending: [], failures: [], providers: [] } },
      {
        url: /\/api\/mutual-funds\/groups/,
        body: {
          groups: [
            {
              name: 'Equity',
              fundCount: 1,
              categories: [{ key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap', helperText: null, fundCount: 1, aumCrore: 1 }],
            },
          ],
          fundCount: 1,
          dataAsOf: '2026-12-24',
        },
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001$/,
        body: { ...fund, category: { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap' }, plans: [], sectorAllocation: [] },
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001\/instalments/,
        body: {
          instalments: ['2024-10-05', '2024-11-05', '2024-12-05'].map((date) => ({
            date,
            navDate: date,
            nav: 20,
            amount: 5000,
            units: 250,
          })),
        },
      },
    ]);
    await page.route(/\/mutual-fund-purchases(\/1)?$/, (route) => {
      if (route.request().method() !== 'GET') {
        sip = { id: 1, userId: 7, schemeCode: '100001', fundName: fund.name, ...route.request().postDataJSON() };
        return route.fulfill({ json: sip });
      }
      return route.fulfill({ json: sip ? [sip] : [] });
    });

    await page.goto('/mutual-funds');
    await page.getByRole('button', { name: /Flexi Cap \(1\)/ }).click();
    await page.getByRole('button', { name: `Buy ${fund.name}` }).click();
    const popup = page.getByRole('dialog');
    await popup.getByLabel(/How did you invest/).selectOption('SIP');
    await popup.getByLabel(/SIP start date/).fill('2024-10-05');
    await popup.getByLabel(/SIP amount per month/).fill('5000');
    await expect(popup).toContainText('₹15,000 invested, 750 units, average price ₹20');
    await page.screenshot({ path: 'test-results/sip-new.png' });
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup).toHaveCount(0);

    await page.getByRole('button', { name: `Buy ${fund.name}` }).click();
    await expect(popup.getByLabel(/SIP amount per month/)).toHaveValue('5000');
    await popup.getByLabel(/SIP amount per month/).fill('7000');
    await expect(popup.getByLabel(/The new amount counts/)).toHaveValue('next');
    await page.screenshot({ path: 'test-results/sip-change.png' });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/sip-phone.png' });
    const [form, field] = [await popup.locator('form').boundingBox(), await popup.getByLabel(/The new amount counts/).boundingBox()];
    expect(field!.x + field!.width).toBeLessThanOrEqual(form!.x + form!.width + 1);
    const box = await popup.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth);
    expect(box).toBeLessThanOrEqual(0);
    await popup.getByRole('button', { name: 'Save' }).scrollIntoViewIfNeeded();
    await page.setViewportSize({ width: 1280, height: 720 });
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup).toHaveCount(0);
    expect(sip).toMatchObject({ sipAmount: 7000, amount: 15000, units: 750, totalsDate: '2024-12-05' });

    await page.getByRole('link', { name: 'See your mutual funds' }).click();
    const panel = page.getByRole('region', { name: 'Your mutual funds' });
    await expect(panel).toContainText('Your running SIPs invest ₹7,000 a month');
    await expect(panel).toContainText('₹18,750');
    await panel.getByRole('button', { name: `Edit ${fund.name}` }).click();
    await expect(popup.getByLabel(/SIP amount per month/)).toHaveValue('7000');
    await popup.getByRole('button', { name: 'Cancel' }).click();
    expect(errors).toEqual([]);
  });

  test('units of a mutual fund are sold, shown with their profit, and held again when the sale is undone', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const purchase = { userId: 7, planType: 'DIRECT', schemeCode: '100001', fundName: 'Sample One Fund' };
    let sales: Record<string, unknown>[] = [];
    await stubBackends(page, [
      {
        url: /\/mutual-fund-purchases$/,
        body: [
          { ...purchase, id: 1, purchaseDate: '2024-12-24', amount: 10000, units: 500 },
          { ...purchase, id: 2, purchaseDate: '2025-12-24', amount: 11000, units: 500 },
        ],
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001$/,
        body: {
          schemeCode: '100001',
          name: 'Sample One Fund',
          category: { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap' },
          expenseRatio: 0.8,
          returns: { return3y: 10, categoryReturn3y: 12 },
          nav: 24.2,
          navDate: '2026-12-24',
          plans: [],
          sectorAllocation: [],
          holdings: [],
        },
      },
      {
        url: /\/api\/mutual-funds\/funds\/100001\/instalments/,
        body: { instalments: [{ date: '2026-12-24', navDate: '2026-12-24', nav: 24.2, amount: 1, units: 0.0413 }] },
      },
    ]);
    await page.route(/\/mutual-fund-sales(\/1)?$/, (route) => {
      const method = route.request().method();
      if (method === 'POST') {
        sales = [{ id: 1, userId: 7, ...route.request().postDataJSON() }];
      } else if (method === 'DELETE') {
        sales = [];
      }
      return route.fulfill(method === 'GET' ? { json: sales } : method === 'POST' ? { status: 201, json: sales[0] } : { status: 204 });
    });

    await page.goto('/portfolio?tab=mutual-funds');
    // Bought twice, so Edit asks which one.
    await page.getByRole('button', { name: 'Edit Sample One Fund' }).click();
    const which = page.getByRole('dialog', { name: 'Which investment?' });
    await expect(which.getByRole('listitem')).toHaveCount(2);
    await which.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Sell Sample One Fund' }).click();
    const popup = page.getByRole('dialog', { name: 'Sell units' });
    await popup.getByLabel(/Date of the sale/).fill('2026-12-24');
    await expect(popup).toContainText('You had 1,000 units on that day.');
    await popup.getByLabel(/How much did you sell/).selectOption('Everything');
    await expect(popup.getByLabel(/Amount received/)).toHaveValue('24200');
    await popup.getByLabel(/How much did you sell/).selectOption('Amount (₹)');
    await popup.getByLabel(/Amount received/).fill('2420');
    await expect(popup.getByLabel(/Units sold/)).toHaveValue('100');
    await popup.getByLabel(/How much did you sell/).selectOption('Units');
    await popup.getByLabel(/Units sold/).fill('1200');
    await popup.getByRole('button', { name: 'Save sale' }).click();
    await expect(popup.getByRole('alert')).toContainText('at most 1,000 units');
    await popup.getByLabel(/Units sold/).fill('500');
    // The oldest 500 units, which cost 10,000.
    await expect(popup).toContainText('These units cost ₹10,000: a profit of ₹2,100 (+21.00%)');
    await expect(popup).toContainText('After this sale you hold 500 units: ₹11,000 invested, now worth ₹12,100 (+10.00%).');
    await page.screenshot({ path: 'test-results/fund-sell.png' });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/fund-sell-phone.png' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await popup.getByRole('button', { name: 'Save sale' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(sales[0]).toMatchObject({ schemeCode: '100001', planType: 'DIRECT', saleDate: '2026-12-24', units: 500, amount: 12100 });

    const sold = page.getByRole('region', { name: 'Sold mutual funds', exact: true });
    await expect(sold.getByRole('row', { name: /Sample One Fund/ })).toContainText('+₹2,100');
    await expect(sold.getByRole('row', { name: /Sample One Fund/ })).toContainText('+10.00%');
    // Sold at the latest NAV: nothing to compare with yet.
    await expect(sold.getByRole('row', { name: /Sample One Fund/ })).toContainText('Too soon to say');
    const held = page.getByRole('region', { name: 'Your mutual funds' });
    // What is left: 500 units that cost 11,000; the Total row follows.
    for (const row of [/Sample One Fund/, /Total/]) {
      await expect(held.getByRole('row', { name: row })).toContainText(/₹11,000.*₹12,100.*\+₹1,100.*\+10\.00%/);
    }
    // The split counts what is left, at today's value.
    await expect(page.getByRole('region', { name: 'By category' }).locator('summary')).toContainText('₹12,100');
    await expect(page.getByRole('button', { name: 'Current value' })).toHaveCount(0);
    const patterns = page.getByRole('region', { name: 'Patterns to learn from' });
    await expect(patterns.locator('details')).toHaveCount(8);
    await expect(patterns).toContainText('Every unit you sold was held for more than a year.');
    // 0.80% of 12,100, and the fund is 2 points behind its category.
    await patterns.getByText('Yearly cost').click();
    await expect(patterns).toContainText('0.80% of ₹12,100');
    await patterns.getByText('Against similar funds').click();
    await expect(patterns).toContainText('-2.00 points');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/fund-sold-${theme}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 800 });
    await patterns.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/fund-patterns-phone.png' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1440, height: 1000 });

    await page.getByRole('tab', { name: 'All portfolios' }).click();
    const widget = page.getByRole('region', { name: 'Mutual funds', exact: true });
    await expect(widget).toContainText('Profit from sales+₹2,100');
    await widget.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/fund-sold-widget.png' });
    await widget.getByRole('button', { name: 'Open mutual funds' }).click();

    await sold.getByRole('button', { name: /Remove the sale of/ }).click();
    await expect(page.getByRole('dialog')).toContainText('the units go back to Your mutual funds');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(sold).toHaveCount(0);
    await expect(held.getByRole('row', { name: /Sample One Fund/ })).toContainText('₹21,000');
    expect(errors).toEqual([]);
  });

  test('sold funds are followed: worth now, the change since the sale and whether it was good', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const names = ['Sample House Large Cap Fund Direct Growth', 'Sample Value Fund Direct Growth', 'Sample Small Cap Fund Direct Growth'];
    const sold = (id: number, amount: number, saleDate: string) => ({
      id,
      userId: 7,
      planType: 'DIRECT',
      schemeCode: `10000${id}`,
      fundName: names[id - 1],
      saleDate,
      units: 500.1234,
      amount,
    });
    await stubBackends(page, [
      {
        url: /\/mutual-fund-purchases$/,
        body: [
          {
            id: 1,
            userId: 7,
            planType: 'DIRECT',
            schemeCode: '100001',
            fundName: names[0],
            purchaseDate: '2023-12-24',
            amount: 100000,
            units: 500.1234,
          },
          {
            id: 2,
            userId: 7,
            planType: 'DIRECT',
            schemeCode: '100002',
            fundName: names[1],
            purchaseDate: '2025-12-24',
            amount: 90000,
            units: 500.1234,
          },
        ],
      },
      // The purchase of the third is not saved any more.
      { url: /\/mutual-fund-sales$/, body: [sold(1, 150000, '2025-12-24'), sold(2, 100000, '2026-06-24'), sold(3, 120000, '2026-07-24')] },
      ...[240, 230, 245].map((nav, index) => ({
        url: new RegExp(`/api/mutual-funds/funds/10000${index + 1}$`),
        body: {
          schemeCode: `10000${index + 1}`,
          name: names[index],
          category: { key: 'equity-elss', group: 'Equity', name: 'ELSS' },
          nav,
          navDate: '2026-12-24',
          plans: [],
          sectorAllocation: [],
          holdings: [],
        },
      })),
    ]);
    await page.goto('/portfolio?tab=mutual-funds');
    const table = page.getByRole('region', { name: 'Sold mutual funds', exact: true });
    await expect(table.getByRole('row', { name: /Large Cap/ })).toContainText('₹1,20,030');
    await expect(table.getByRole('row', { name: /Large Cap/ })).toContainText('-19.98% since sale');
    await expect(table.getByRole('row', { name: /Large Cap/ })).toContainText('Good sale');
    await expect(table.getByRole('row', { name: /Value Fund/ })).toContainText(/\+11\.11%\s*in 5 months/);
    await expect(table.getByRole('row', { name: /Value Fund/ })).toContainText('Sold too early');
    await expect(table.getByRole('row', { name: /Small Cap/ })).toContainText('About the same');
    await expect(table.getByRole('row', { name: /Large Cap/ })).toContainText('500.12');
    await expect(table).toContainText('would be worth now, on 24 Dec 2026');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await table.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/sold-review-${theme}.png` });
    }
    const hidden = await table
      .getByRole('region', { name: 'Sold mutual funds table' })
      .evaluate((region) => region.scrollWidth - region.clientWidth);
    expect(hidden).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 800 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('the mutual funds tab shows the yearly return and what the funds and own stocks have in common', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const purchase = { userId: 7, planType: 'DIRECT', purchaseDate: '2024-12-24', amount: 10000 };
    const fund = (schemeCode: string, name: string, companies: Record<string, number>) => ({
      url: new RegExp(`/api/mutual-funds/funds/${schemeCode}$`),
      body: {
        schemeCode,
        name,
        category: { key: 'equity-flexi-cap', group: 'Equity', name: 'Flexi Cap' },
        nav: 24.2,
        navDate: '2026-12-24',
        plans: [],
        sectorAllocation: [{ name: 'Financial', percent: 60 }],
        holdings: Object.entries(companies).map(([companyName, weightPercent]) => ({
          companyName,
          weightPercent,
          sectorName: 'Financial',
          instrumentName: 'Equity',
          assetClass: 'Equity',
        })),
      },
    });
    await stubBackends(page, [
      {
        url: /\/mutual-fund-purchases$/,
        body: [
          { ...purchase, id: 1, schemeCode: '100001', fundName: 'Sample One', units: 500 },
          { ...purchase, id: 2, schemeCode: '100002', fundName: 'Sample Two', units: 500 },
        ],
      },
      fund('100001', 'Sample One Fund', { 'Sample Bank Ltd': 10, 'Sample Steel Ltd': 5, 'Sample Foods Ltd': 4 }),
      fund('100002', 'Sample Two Fund', { 'Sample Bank Ltd': 8, 'Sample Steel Ltd': 7 }),
      {
        url: /\/api\/market\/india$/,
        method: 'POST',
        body: { rows: [{ symbol: 'SFOODS', price: { value: 550, source: 'NSE', asOf: null } }], refreshing: [] },
      },
      {
        url: /\/stock-holdings\/India$/,
        body: [
          {
            id: 3,
            userId: 7,
            country: 'India',
            currency: 'INR',
            symbol: 'SFOODS',
            exchange: 'NSE',
            name: 'SAMPLE FOODS LIMITED',
            assetType: 'STOCK',
            quantity: 10,
            averageCost: 500,
          },
        ],
      },
    ]);

    await page.goto('/portfolio?tab=mutual-funds');
    // 10,000 grew to 12,100 in two years.
    const held = page.getByRole('region', { name: 'Your mutual funds' });
    await expect(held.getByRole('row', { name: /Sample One Fund/ })).toContainText('+10.00%');
    const repeated = page.getByRole('region', { name: 'Companies you hold more than once' });
    await expect(repeated.locator('summary')).toHaveText([
      // At today's prices: 10 shares at 550 and 4% of 12,100.
      /SAMPLE FOODS LIMITED.*₹5,984/,
      /Sample Bank Ltd.*₹2,178/,
      /Sample Steel Ltd.*₹1,452/,
    ]);
    await repeated.locator('summary').first().click();
    await expect(repeated.getByRole('listitem').first()).toContainText('Your own shares (SFOODS)');
    const pairs = page.getByRole('region', { name: 'Overlap between funds' });
    await expect(pairs.locator('summary')).toContainText('13.00%');
    await expect(pairs.locator('summary')).toContainText('2 companies in both. Most: Sample Bank Ltd 8.00%, Sample Steel Ltd 5.00%');
    await expect(pairs.locator('summary strong')).toHaveText(['Sample One Fund', 'Sample Two Fund', '13.00%']);
    // The most alike pair is open from the start.
    await expect(pairs.getByRole('row', { name: /Sample Bank Ltd/ })).toHaveText(/10\.00%\s*8\.00%\s*8\.00%/);
    await expect(pairs.getByRole('row')).toHaveCount(3);
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/overlap-${theme}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/overlap-phone.png', fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('sells a US stock, follows the sale and shows what the ETFs and own stocks have in common', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const base = { userId: 7, country: 'US', currency: 'USD', averageCost: 100 };
    let holdings: Record<string, unknown>[] = [
      {
        ...base,
        id: 1,
        symbol: 'CHIP',
        name: 'Chip Makers, Inc. - Class A Common Stock',
        assetType: 'STOCK',
        quantity: 10,
        sector: 'Technology',
      },
      { ...base, id: 2, symbol: 'ONE', name: 'Sample One ETF', assetType: 'ETF', quantity: 10 },
      { ...base, id: 3, symbol: 'TWO', name: 'Sample Two ETF', assetType: 'ETF', quantity: 5 },
      { ...base, id: 4, symbol: 'SILVER', name: 'Sample Silver Trust', assetType: 'ETF', quantity: 1 },
    ];
    let sales: Record<string, unknown>[] = [];
    const company = (name: string, id: string, weightPercent: number) => ({
      name,
      ids: [id],
      weightPercent,
      ...(id === 'CUSIP:1' ? { sector: 'Semiconductors', marketCap: 50e9 } : { sector: 'Machinery', size: 'MID' }),
    });
    const price = (symbol: string, value: number) => ({ symbol, price: { value, source: 'Test', asOf: '2026-12-30T20:00:00Z' } });
    await stubBackends(page, [
      {
        url: /\/api\/market\/us$/,
        method: 'POST',
        body: {
          rows: [
            { ...price('CHIP', 150), marketCap: { value: 50e9, source: 'Test' } },
            price('ONE', 100),
            price('TWO', 100),
            price('SILVER', 100),
          ],
          refreshing: [],
        },
      },
      {
        url: /\/api\/market\/us\/etf-holdings$/,
        method: 'POST',
        body: {
          rows: [
            {
              symbol: 'ONE',
              status: 'READY',
              asOf: '2026-09-30',
              companies: [company('Robots Ltd', 'CUSIP:2', 20), company('CHIP MAKERS INC', 'CUSIP:1', 10)],
            },
            { symbol: 'SILVER', status: 'NO_COMPANIES', companies: [] },
            {
              symbol: 'TWO',
              status: 'READY',
              asOf: '2026-10-31',
              companies: [company('Robot Systems', 'CUSIP:2', 30), company('Chip Makers', 'CUSIP:1', 8)],
            },
          ],
          refreshing: [],
        },
      },
    ]);
    await page.route(/\/stock-holdings\/US$/, (route) => route.fulfill({ json: holdings }));
    await page.route(/\/stock-holdings\/US\/1\/purchases$/, (route) => {
      expect(route.request().postDataJSON()).toEqual({ quantity: 10, price: 200 });
      holdings = holdings.map((one) => (one['id'] === 1 ? { ...one, quantity: 20, averageCost: 150 } : one));
      return route.fulfill({ json: holdings[0] });
    });
    await page.route(/\/stock-sales\/US(\/9)?$/, (route) => {
      const method = route.request().method();
      if (method === 'POST') {
        const sent = route.request().postDataJSON();
        sales = [{ ...base, id: 9, symbol: 'CHIP', name: 'Chip Makers, Inc.', assetType: 'STOCK', ...sent }];
        holdings = holdings.map((one) => (one['id'] === sent.holdingId ? { ...one, quantity: 10 - sent.quantity } : one));
        return route.fulfill({ status: 201, json: sales[0] });
      }
      if (method === 'DELETE') {
        sales = [];
        holdings = holdings.map((one) => (one['id'] === 1 ? { ...one, quantity: 10 } : one));
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: sales });
    });

    await page.goto('/portfolio?tab=us-holdings');
    const sold = page.getByRole('region', { name: 'Sold US stocks & ETFs', exact: true });
    await expect(page.getByRole('button', { name: 'Sell CHIP' })).toBeVisible();
    await expect(sold).toHaveCount(0);

    const hidden = await page
      .getByRole('button', { name: 'Remove CHIP' })
      .evaluate((button) => button.getBoundingClientRect().right - button.closest('.table-wrap')!.getBoundingClientRect().right);
    expect(hidden).toBeLessThanOrEqual(0);
    const heights = await page
      .getByRole('region', { name: 'US stocks and ETFs table' })
      .locator('tbody tr')
      .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
    heights.forEach((height) => expect(height).toBeLessThan(56));
    await page.screenshot({ path: 'test-results/us-table.png' });

    // Own shares 1,500, 10% of 1,000 and 8% of 500.
    const repeated = page.getByRole('region', { name: 'Companies you hold more than once' });
    await expect(repeated.locator('summary')).toHaveText([/Chip Makers, Inc\..*\$1,640/, /Robots Ltd.*\$350/]);
    const pairs = page.getByRole('region', { name: 'Overlap between ETFs' });
    await expect(pairs.locator('summary strong')).toHaveText(['ONE', 'TWO', '28.00%']);
    await expect(page.getByText('No company shares are reported for: SILVER.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'By category' }).locator('summary')).toHaveText([
      /Stocks.*CHIP.*\$1,500/,
      /ETFs.*ONE, TWO.*\$1,500/,
      /Gold & commodities.*\$100/,
    ]);
    // CHIP itself, a third of ONE and 8 of the 38 percent of TWO.
    await expect(page.getByRole('region', { name: 'By company size' }).locator('summary')).toHaveText([
      /Large cap.*\$1,939/,
      /Mid cap.*\$1,061/,
      /Not companies.*\$100/,
    ]);
    await expect(page.getByRole('region', { name: 'By sector' }).locator('summary')).toHaveText([
      /Technology.*CHIP, ONE, TWO.*\$1,939/,
      /Industrials.*\$1,061/,
      /Gold & commodities.*\$100/,
    ]);
    await expect(page.getByRole('columnheader', { name: /^Price/ })).toHaveText(/Price\s*30 Dec 2026$/);
    const stockPatterns = page.getByRole('region', { name: 'Patterns to learn from' });
    await expect(stockPatterns.locator('details')).toHaveCount(6);
    await expect(stockPatterns).toContainText('1 company above 10% and 2 sectors above 25%');
    for (const text of ['CHIP', 'Chip Makers, Inc. - Class A Common Stock']) {
      const link = page.getByRole('link', { name: `${text} (full analysis of CHIP`, exact: false }).first();
      await expect(link).toHaveAttribute('href', '/stock/us/CHIP');
      await expect(link).toHaveAttribute('target', '_blank');
    }

    // The widgets close and open together, and stay closed after a reload.
    const widgets = page.getByRole('button', { name: 'Where your US stocks & ETFs money is' });
    await widgets.click();
    await expect(widgets).toHaveAttribute('aria-expanded', 'false');
    await expect(repeated).toHaveCount(0);
    await page.reload();
    await expect(widgets).toHaveAttribute('aria-expanded', 'false');
    await widgets.click();
    await expect(repeated).toBeVisible();

    await page.getByRole('button', { name: 'Sell CHIP' }).click();
    const popup = page.getByRole('dialog', { name: 'Sell CHIP' });
    await popup.getByLabel('Date of the sale').fill('2026-06-24');
    await popup.getByLabel(/How much did you sell/).selectOption('Everything');
    await expect(popup.getByLabel(/Amount received/)).toHaveValue('1500');
    await expect(popup).toContainText('After this sale you hold no CHIP.');
    await popup.getByLabel(/How much did you sell/).selectOption('Shares');
    await popup.getByLabel('Shares sold').fill('11');
    await popup.getByRole('button', { name: 'Save sale' }).click();
    await expect(popup.getByRole('alert')).toContainText('at most 10 shares');
    await popup.getByLabel('Shares sold').fill('4');
    await popup.getByLabel(/Selling price per share/).fill('200');
    await expect(popup.getByLabel(/Amount received/)).toHaveValue('800');
    await popup.getByLabel(/Date you bought them/).fill('2024-06-24');
    await expect(popup).toContainText('These shares cost $400: a profit of $400 (+100.00%).');
    await expect(popup).toContainText('After this sale you hold 6 shares, now worth $900.');
    await page.screenshot({ path: 'test-results/stock-sell.png' });
    await popup.getByRole('button', { name: 'Save sale' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(sales[0]).toMatchObject({ holdingId: 1, saleDate: '2026-06-24', boughtDate: '2024-06-24', quantity: 4, amount: 800 });

    const row = sold.getByRole('row', { name: /CHIP/ });
    await expect(row).toContainText('+$400');
    await expect(row).toContainText('+41.42%');
    // 4 shares at 150 are worth 600 now, a quarter less than was received.
    await expect(row).toContainText('$600');
    await expect(row).toContainText('Good sale');
    await expect(row).toContainText('-25.00% since sale');
    // The analysis counts the 6 shares that are left.
    await expect(repeated.locator('summary').first()).toContainText('$1,040');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/stock-sold-${theme}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/stock-sold-phone.png', fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1440, height: 1000 });

    // What was sold is the last section, and its title closes it.
    const soldTitle = sold.getByRole('button', { name: 'Sold US stocks & ETFs', exact: true });
    expect((await sold.boundingBox())!.y).toBeGreaterThan((await pairs.boundingBox())!.y);
    await soldTitle.click();
    await expect(sold.getByRole('table')).toHaveCount(0);
    await soldTitle.click();

    await sold.getByRole('button', { name: /Remove the sale of CHIP/ }).click();
    await expect(page.getByRole('dialog')).toContainText('the shares go back to your US holdings');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(sold).toHaveCount(0);
    await expect(repeated.locator('summary').first()).toContainText('$1,640');

    await page.getByRole('button', { name: 'Buy CHIP' }).click();
    const buy = page.getByRole('dialog', { name: 'Buy CHIP' });
    await buy.getByLabel('Shares bought').fill('10');
    await buy.getByLabel(/Price paid per share/).fill('200');
    await expect(buy).toContainText('After this you hold 20 shares, bought for $150 each on average (now $100).');
    await buy.getByRole('button', { name: 'Save purchase' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const held = page.getByRole('region', { name: 'US stocks and ETFs table', exact: true }).getByRole('row', { name: /CHIP/ });
    await expect(held).toHaveCount(1);
    await expect(held).toContainText('$3,000');
    expect(errors).toEqual([]);
  });

  test('a fund without a usable date says so instead of a dash, and the total goes on with the others', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const purchase = { userId: 7, planType: 'DIRECT' };
    const sip = { ...purchase, investmentType: 'SIP', sipAmount: 1000, totalsDate: '2026-12-24' };
    const holding = (companyName: string, weightPercent: number, companyMarketCapCrore: number | null) => ({
      companyName,
      weightPercent,
      companyMarketCapCrore,
      sectorName: 'Financial',
      instrumentName: 'Equity',
    });
    const fund = (schemeCode: string, name: string, launchDate: string, holdings: unknown[]) => ({
      url: new RegExp(`/api/mutual-funds/funds/${schemeCode}$`),
      body: {
        schemeCode,
        name,
        launchDate,
        category: { key: 'equity-elss', group: 'Equity', name: 'ELSS' },
        nav: 24.2,
        navDate: '2026-12-24',
        plans: [],
        sectorAllocation: [{ name: 'Financial', percent: 60 }],
        holdings,
      },
    });
    await stubBackends(page, [
      {
        url: /\/mutual-fund-purchases$/,
        body: [
          { ...purchase, id: 1, schemeCode: '100001', fundName: 'One', purchaseDate: '2021-01-01', amount: 10000, units: 500 },
          { ...sip, id: 2, schemeCode: '100002', fundName: 'Two', amount: 30000, units: 1500 },
          { ...sip, id: 3, schemeCode: '100003', fundName: 'Three', amount: 8000, units: 350 },
        ],
      },
      { url: /\/instalments/, body: { instalments: [] } },
      fund('100001', 'Sample House Infrastructure Fund Direct Growth', '2025-12-05', [
        holding('Sample Bank Ltd', 40, 200000),
        holding('Sample Steel Ltd', 30, 50000),
        holding('Sample Foods Ltd', 20, 900),
      ]),
      fund('100002', 'Sample House ELSS Tax Saver Fund Direct Growth', '2015-12-28', [
        holding('Sample Bank Ltd', 60, 200000),
        holding('Sample Steel Ltd', 20, 50000),
        holding('Sample Not Listed Ltd', 5, null),
      ]),
      fund('100003', 'Sample Value Fund Direct Growth', '2006-03-13', [holding('Sample Bank Ltd', 30, 200000)]),
    ]);

    await page.goto('/portfolio?tab=mutual-funds');
    const held = page.getByRole('region', { name: 'Your mutual funds' });
    await expect(held.getByRole('row', { name: /ELSS Tax Saver/ })).toContainText(/≈ \+\d/);
    await expect(held.getByRole('row', { name: /Value Fund/ })).toContainText(/≈ 7 months\s*\+5\.88% so far/);
    await expect(held.getByRole('row', { name: /ELSS Tax Saver/ })).toContainText('≈ 2 yr 5 mo');
    await expect(held).toContainText('leaves out Sample Value Fund, held for less than a year');
    await expect(held.getByRole('row', { name: /Total/ })).toContainText(/≈ \+\d/);
    await expect(held).toContainText('The total yearly return leaves out Sample House Infrastructure Fund');
    const sizes = page.getByRole('region', { name: 'By company size' });
    await expect(sizes.locator('.fund')).toHaveCount(4);
    await expect(sizes.locator('.fund').filter({ hasText: 'Infrastructure' })).toContainText(
      /Large cap 40.00%\s*Mid cap 30.00%\s*Small cap 20.00%/,
    );

    // The four buttons of a fund stand on one line, inside the table's width.
    const buttons = held.getByRole('row', { name: /Value Fund/ }).locator('.row-actions button');
    await expect(buttons).toHaveText(['Buy more', 'Sell', 'Edit', 'Remove']);
    const tops = await buttons.evaluateAll((all) => all.map((button) => Math.round(button.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.screenshot({ path: `test-results/funds-dates-${theme}.png`, fullPage: true });
    }
    const hidden = await held
      .getByRole('region', { name: 'Mutual funds table' })
      .evaluate((table) => table.scrollWidth - table.clientWidth);
    expect(hidden).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.screenshot({ path: 'test-results/funds-dates-phone.png', fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1440, height: 1000 });

    await held.getByRole('button', { name: /Check the date/ }).click();
    await expect(page.getByRole('dialog').getByLabel(/Date of purchase/)).toHaveValue('2021-01-01');
    expect(errors).toEqual([]);
  });

  test('tabs show one part at a time, work with the keyboard and stay open after a refresh', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page);
    await page.goto('/portfolio');
    const tab = (name: string) => page.getByRole('tab', { name });
    const usTable = page.getByRole('heading', { name: 'US stocks & ETFs portfolio' });

    await expect(tab('All portfolios')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'All portfolios' })).toBeVisible();
    await expect(usTable).toBeHidden();

    await tab('US holdings').click();
    await expect(page).toHaveURL(/tab=us-holdings$/);
    await expect(usTable).toBeVisible();
    await expect(page.getByRole('heading', { name: 'All portfolios' })).toBeHidden();

    await page.keyboard.press('ArrowRight');
    await expect(tab('India holdings')).toBeFocused();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'India stocks & ETFs portfolio' })).toBeVisible();
    await expect(usTable).toBeHidden();

    await page.goto('/portfolio?tab=unknown');
    await expect(tab('All portfolios')).toHaveAttribute('aria-selected', 'true');
    expect(errors).toEqual([]);
  });
});
