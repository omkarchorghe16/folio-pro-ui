import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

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

    for (const [link, path] of [
      ['Sectors', /\/sectors$/], ['ETFs', /\/etfs$/], ['Mutual Funds', /\/mutual-funds$/],
      ['US Watchlist', /\/watchlists\/us$/], ['India Watchlist', /\/watchlists\/india$/], ['Dashboard', /\/dashboard$/],
    ] as const) {
      await nav.getByRole('link', { name: link, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(nav.getByRole('link', { name: link, exact: true })).toHaveClass(/active/);
    }
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('searching a ticker and picking it opens that stock\'s page', async ({ page }) => {
    const errors = collectScriptErrors(page);
    await stubBackends(page, [
      { url: /\/api\/us\/nasdaq\/symbols\?.*query=aapl/i, body: [{ symbol: 'AAPL', name: 'Apple Inc. - Common Stock', type: 'EQUITY', exchange: 'NASDAQ' }] },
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
      body: [{
        id: 1, name: 'Tech leaders', market: 'US', currency: 'USD', userId: 1, isFavorite: true,
        items: [
          { id: 11, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false },
          { id: 12, symbol: 'MSFT', name: 'Microsoft Corporation', isFavorite: false },
        ],
      }],
    };
    const usPrices: Stub = {
      url: /\/api\/market\/us$/, method: 'POST',
      body: { rows: [{ symbol: 'AAPL', price: { value: 190.5, source: 'FMP', asOf: null } }], refreshing: [] },
    };
    await stubBackends(page, [usLists, usPrices]);
    await page.goto('/watchlists/us');

    await expect(page.getByText('Tech leaders').first()).toBeVisible();
    await expect(page.getByText('AAPL').first()).toBeVisible();
    await expect(page.getByText('MSFT').first()).toBeVisible();
    await expect(page.getByRole('row', { name: /AAPL/ })).toContainText('190.5');

    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'India Watchlist' }).click();
    await expect(page).toHaveURL(/\/watchlists\/india$/);
    await expect(page.getByText('AAPL')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('Admin: a prompt is edited in the popup, saved, and the popup closes', async ({ page }) => {
    const errors = collectScriptErrors(page);
    const summary = (key: string, title: string) => ({ key, title, description: title, saved: false, updatedAt: null });
    const detail = {
      ...summary('etf-analysis', 'ETF analysis prompt'), content: 'Analyse {{symbol}}', fileStatus: 'IN_SYNC',
      fileName: 'etf-analysis-prompt.txt', placeholders: ['{{symbol}}'], groqCharacterLimit: 2500,
    };
    await stubBackends(page, [
      { url: /\/api\/prompts$/, body: [
        summary('stock-analysis', 'Stock analysis prompt'), summary('etf-analysis', 'ETF analysis prompt'),
        summary('mf-fund-analysis', 'Mutual fund analysis prompt'), summary('crypto-analysis', 'Crypto analysis prompt'),
      ] },
      { url: /\/api\/prompts\/etf-analysis$/, body: detail },
      { url: /\/api\/prompts\/etf-analysis$/, method: 'PUT', body: { ...detail, saved: true, content: 'Study {{symbol}}' } },
    ]);
    await page.goto('/admin');

    // The prompts are grouped by asset type.
    for (const group of ['Stocks', 'ETFs', 'Mutual funds', 'Crypto']) {
      await expect(page.getByRole('heading', { name: group, exact: true })).toBeVisible();
    }

    await page.getByRole('button', { name: 'Edit ETF analysis prompt' }).click();
    const popup = page.getByRole('dialog');
    const text = popup.getByRole('textbox', { name: 'Prompt' });
    await expect(text).toHaveValue('Analyse {{symbol}}');
    await text.fill('Study {{symbol}}');

    const saved = page.waitForRequest((request) => request.method() === 'PUT' && /\/api\/prompts\/etf-analysis$/.test(request.url()));
    await popup.getByRole('button', { name: 'Save' }).click();
    expect((await saved).postDataJSON()).toEqual({ content: 'Study {{symbol}}' });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
