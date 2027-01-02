import { expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

/** The left menu of Crypto, ETFs and Mutual Funds: favorites first, one group open at a time, the filter always in reach. */
const groupNames = ['Long list of everything', 'DeFi', 'Payments & store of value in many countries', 'Gaming', 'Meme', 'AI & data'];
const items = Array.from({ length: 46 }, (_, index) => ({
  id: index + 1,
  symbol: `C${index + 1}`,
  name: `Item ${index + 1} with a rather long name Direct Growth`,
  favorite: index < 3,
}));
const idsOf = (group: number) => items.slice(...(group === 0 ? [0, 16] : [10 + group * 6, 16 + group * 6])).map(({ id }) => id);
const groups = groupNames.map((name, index) => ({ id: index + 1, name, sortOrder: index + 1, favorite: index === 1 }));
const funds = items.map((item) => ({ schemeCode: `${item.id}`, name: item.name, categoryKey: 'x' }));
const categories = groups.map(({ id, name }) => ({
  key: `k${id}`,
  group: 'Equity',
  name,
  helperText: null,
  fundCount: idsOf(id - 1).length,
}));

const etfCatalog = (market: string): Stub => ({
  url: new RegExp(`/etf-catalog/${market}`),
  body: { market, categories: groups.map((group, index) => ({ ...group, kind: 'TYPE', etfIds: idsOf(index) })), etfs: items },
});
const fundPage = (codes: number[]) => ({ funds: funds.filter((fund) => codes.includes(+fund.schemeCode)), page: 0, size: 500, total: 16 });

const menus: { name: string; route: string; label: string; favorites: string; stubs: Stub[] }[] = [
  {
    name: 'crypto',
    route: '/crypto',
    label: 'Crypto',
    favorites: 'Favorite coins (3)',
    stubs: [
      { url: /\/crypto-catalog/, body: { categories: groups.map((group, index) => ({ ...group, coinIds: idsOf(index) })), coins: items } },
    ],
  },
  { name: 'etfs-us', route: '/etfs/us', label: 'ETFs', favorites: 'Favorite ETFs (3)', stubs: [etfCatalog('us')] },
  { name: 'etfs-india', route: '/etfs/india', label: 'ETFs', favorites: 'Favorite ETFs (3)', stubs: [etfCatalog('india')] },
  {
    name: 'funds',
    route: '/mutual-funds',
    label: 'Mutual fund categories',
    favorites: 'Favorite funds (3)',
    stubs: [
      {
        url: /\/mutual-fund-preferences/,
        body: { favoriteFunds: ['1', '2', '3'], favoriteCategories: ['k2'], categoryOrder: [], fundOrders: {} },
      },
      {
        url: /\/api\/mutual-funds\/groups/,
        body: { groups: [{ name: 'Equity', fundCount: 46, categories }], fundCount: 46, dataAsOf: null },
      },
      { url: /\/funds\?.*codes=/, body: fundPage([1, 2, 3]) },
      ...groups.map(({ id }) => ({ url: new RegExp(`/funds\\?.*category=k${id}`), body: fundPage(idsOf(id - 1)) })),
    ],
  },
];

for (const width of [1440, 390]) {
  for (const { name, route, label, favorites, stubs } of menus) {
    test(`the ${name} menu opens on favorites and keeps the filter on top (${width})`, async ({ page }) => {
      const errors = collectScriptErrors(page);
      await page.setViewportSize({ width, height: 800 });
      await stubBackends(page, stubs);
      await page.goto(route);
      const menu = page.getByRole('navigation', { name: label, exact: true });
      const fits = async () => expect(await menu.evaluate((list) => list.scrollWidth - list.clientWidth)).toBe(0);
      await expect(menu.getByRole('button', { name: favorites })).toBeVisible();
      await menu.getByRole('button', { name: /▸ DeFi/ }).click();
      await expect(menu.getByText('Item 17 with')).toBeVisible();
      await fits();
      await page.screenshot({ path: `test-results/menu-${name}-favorites-${width}.png` });

      await menu.getByRole('button', { name: 'All', exact: true }).click();
      await menu.getByRole('button', { name: /▸ Long list/ }).click();
      await menu.getByRole('button', { name: 'Show all 16' }).click();

      const filter = menu.getByRole('searchbox');
      // Both places are read at once, because the page may still be scrolling to what was picked.
      const top = (target = filter) =>
        target.evaluate((row) => row.getBoundingClientRect().top - row.closest('nav')!.getBoundingClientRect().top);
      const before = await top();
      await menu.evaluate((list) => (list.scrollTop = list.scrollHeight));
      expect(await menu.evaluate((list) => list.scrollTop)).toBeGreaterThan(50);
      expect(Math.abs((await top()) - before)).toBeLessThan(13);
      await fits();
      await page.screenshot({ path: `test-results/menu-${name}-scrolled-${width}.png` });

      // The long group above closes, and the row that was pressed can still be seen in the menu.
      const next = menu.getByRole('button', { name: /[▸▾] Payments/ });
      await next.click();
      await expect(next).toHaveAttribute('aria-expanded', 'true');
      await expect(menu.getByRole('button', { name: /▸ Long list/ })).toHaveCount(1);
      const place = await top(next);
      expect(place).toBeGreaterThan(0);
      expect(place).toBeLessThan((await menu.boundingBox())!.height);

      await menu.getByRole('button', { name: 'Arrange' }).click();
      await expect(menu.getByRole('button', { name: 'Move DeFi' })).toBeVisible();
      await fits();
      await page.screenshot({ path: `test-results/menu-${name}-arrange-${width}.png` });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}
