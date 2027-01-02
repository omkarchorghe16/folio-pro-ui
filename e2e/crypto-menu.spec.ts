import { expect, test } from '@playwright/test';
import { collectScriptErrors, stubBackends } from './support';

/** The left menu of the Crypto page: favorites first, one group open at a time, the filter always in reach. */
const coins = Array.from({ length: 46 }, (_, index) => ({
  id: index + 1,
  symbol: `C${index + 1}`,
  name: `Coin ${index + 1}`,
  favorite: index < 3,
}));
const categories = ['Layer 1 blockchains', 'DeFi', 'Payments & store of value', 'Gaming & metaverse', 'Meme coins', 'AI & data'].map(
  (name, index) => ({
    id: index + 1,
    name,
    sortOrder: index + 1,
    coinIds: index === 0 ? coins.slice(0, 16).map(({ id }) => id) : coins.slice(10 + index * 6, 16 + index * 6).map(({ id }) => id),
    favorite: index === 1,
  }),
);

/** Long enough to scroll, as a saved analysis is: the menu stays beside it. */
const empty = 'useCases stats technology coins drivers risks competitors developments'.split(' ').map((field) => [field, []]);
const sections = Array.from({ length: 8 }, (_, index) => ({
  title: `Part ${index}`,
  text: 'A longer text that wraps over a few lines. '.repeat(20),
  bullets: [],
  columns: [],
  rows: [],
}));
const content = { summary: 'A summary.', ...Object.fromEntries(empty), tokenomics: null, performance: null, verdict: null, sections };
const analysis = {
  analyses: [{ provider: 'GROQ', model: 'test-model', generatedAt: '2026-12-20T10:00:00Z', content }],
  pending: [],
  failures: [],
  providers: [],
};

for (const width of [1440, 390]) {
  test(`the Crypto menu opens on favorites and keeps the filter on top (${width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await stubBackends(page, [
      { url: /\/crypto-catalog/, body: { categories, coins } },
      { url: /\/api\/crypto\/analysis/, body: analysis },
    ]);
    await page.goto('/crypto');
    const menu = page.getByRole('navigation', { name: 'Crypto' });
    await expect(menu.getByRole('button', { name: 'Favorite coins (3)' })).toBeVisible();
    await page.screenshot({ path: `test-results/crypto-favorites-${width}.png` });

    await menu.getByRole('button', { name: 'All', exact: true }).click();
    await menu.getByRole('button', { name: /▸ Layer 1/ }).click();
    await menu.getByRole('button', { name: 'Show all 16' }).click();
    await page.screenshot({ path: `test-results/crypto-all-${width}.png` });

    const filter = menu.getByRole('searchbox');
    const top = async (target = filter) => (await target.boundingBox())!.y - (await menu.boundingBox())!.y;
    const before = await top();
    const next = menu.getByRole('button', { name: /[▸▾] Payments/ });
    await menu.evaluate((list) => (list.scrollTop = list.scrollHeight));
    expect(await menu.evaluate((list) => list.scrollTop)).toBeGreaterThan(50);
    expect(Math.abs((await top()) - before)).toBeLessThan(13);
    await expect(filter).toBeInViewport();
    expect(await menu.evaluate((list) => list.scrollWidth - list.clientWidth)).toBe(0);
    await page.screenshot({ path: `test-results/crypto-scrolled-${width}.png` });

    // The long group above closes, and the row that was pressed can still be seen in the menu.
    await next.click();
    await expect(menu.getByRole('button', { name: /▾/ }).filter({ hasText: 'coins' })).toHaveCount(1);
    const place = await top(next);
    expect(place).toBeGreaterThan(0);
    expect(place).toBeLessThan((await menu.boundingBox())!.height);

    await menu.getByRole('button', { name: 'Arrange' }).click();
    await page.screenshot({ path: `test-results/crypto-arrange-${width}.png` });
    await expect(menu.getByRole('button', { name: 'Move DeFi' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}
