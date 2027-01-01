import { StockHolding } from '../../../core/portfolio/stock-holdings.models';
import { StockSale } from '../../../core/portfolio/stock-sales.models';
import { toHoldingRow } from '../../dashboard/holding-calculations';
import { toSoldStock } from '../holdings/stock-sale-calculations';
import { StockPatternFacts, stockPatterns } from './stock-patterns';

const TODAY = '2026-12-31';
const held = (symbol: string, price: number, assetType: 'STOCK' | 'ETF' = 'STOCK', quantity = 1) =>
  toHoldingRow({ id: 1, symbol, name: symbol, assetType, quantity, averageCost: 100 } as StockHolding, {
    symbol,
    price,
    dayChangePercent: null,
    asOf: null,
  });
const sold = (change: Partial<StockSale>, price: number) =>
  toSoldStock(
    {
      id: 1,
      userId: 1,
      country: 'US',
      symbol: 'SOLD',
      name: 'Sold',
      assetType: 'STOCK',
      saleDate: '2026-06-30',
      quantity: 10,
      averageCost: 100,
      amount: 1500,
      ...change,
    },
    { symbol: 'SOLD', price, dayChangePercent: null, asOf: null },
    TODAY,
  );
const find = (title: string, facts: Partial<StockPatternFacts>) =>
  stockPatterns({
    market: 'US',
    rows: [],
    sold: [],
    sectors: [],
    pairs: [],
    maxHolding: 10,
    maxSector: 25,
    money: (amount) => `$${Math.round(amount)}`,
    ...facts,
  }).find((pattern) => pattern.title === title);

describe('stock patterns', () => {
  it('tells what sold shares would be worth now', () => {
    expect(find('Sold too early?', { sold: [sold({}, 200)] })).toMatchObject({
      tone: 'watch',
      finding: 'Shares you sold would be worth $500 more now.',
      rows: [{ value: '−$500', sign: -500 }],
    });
    expect(find('Sold too early?', { sold: [sold({}, 100)] })).toMatchObject({
      tone: 'fine',
      finding: 'What you sold is worth $500 less now.',
    });
    expect(find('Sold too early?', {})).toMatchObject({ tone: 'unknown', finding: 'You have not sold anything yet.' });
  });

  it('finds holdings far below their cost beside sales with a profit', () => {
    const pattern = find('Winners sold, losers kept?', {
      rows: [held('DOWN', 50), held('BIT', 95), held('UP', 200)],
      sold: [sold({}, 100), sold({ id: 2, amount: 900 }, 100)],
    });

    expect(pattern?.finding).toBe('1 of 3 you hold is at least 10% below the cost. 1 of your 2 sales made a profit.');
    expect(pattern?.rows).toMatchObject([{ key: 'DOWN', value: '−50.00%' }]);
    expect(pattern?.rows[0].detail).toContain('rise 100.00%');
  });

  it('finds sales within a year of buying, and leaves out those without a day', () => {
    const sales = [
      sold({ id: 1, boughtDate: '2025-06-30' }, 1),
      sold({ id: 2, boughtDate: '2025-06-29' }, 1),
      sold({ id: 3, boughtDate: null }, 1),
    ];

    expect(find('Short holds', { sold: sales })).toMatchObject({
      finding: '1 of 2 sales came within a year of buying.',
      rows: [{ key: '1' }],
    });
    expect(find('Short holds', { sold: [sales[2]] })?.tone).toBe('unknown');
  });

  it('holds single companies and sectors against the limits of the person', () => {
    const sector = (name: string, share: number) => ({ name, share, amount: share, funds: [] });
    const rows = [held('BIG', 100), held('FUND', 900, 'ETF')];
    const sectors = [sector('Technology', 60), sector('Sector not known', 30), sector('Energy', 10)];

    expect(find('Too much in one place', { rows, sectors, maxHolding: 9 })).toMatchObject({
      tone: 'watch',
      finding: 'You have 1 company above 9% and 1 sector above 25%.',
      rows: [{ name: 'BIG' }, { name: 'Technology' }],
    });
    expect(find('Too much in one place', { rows, sectors, maxSector: 60 })?.tone).toBe('fine');
  });

  it('compares ETFs in the US only, and finds holdings too small to matter', () => {
    const rows = [held('A', 500, 'ETF'), held('B', 500, 'ETF'), held('C', 500), held('D', 500), held('TINY', 10)];
    const pairs = [{ key: 'A-B', first: 'A', second: 'B', overlap: 55, companies: [] }];

    expect(find('ETFs that hold the same', { rows, pairs })).toMatchObject({ tone: 'watch', rows: [{ name: 'A', detail: 'and B' }] });
    expect(find('ETFs that hold the same', { rows, market: 'India' })).toBeUndefined();
    expect(find('Too small to matter', { rows })?.rows.map(({ name }) => name)).toEqual(['TINY']);
    expect(find('Too small to matter', { rows: rows.slice(1) })?.tone).toBe('unknown');
  });
});
