import { StockHolding } from '../../core/portfolio/stock-holdings.models';
import { toHoldingRow } from './holding-calculations';
import { SizeGroup, allocateBySize, sizeOfCompany, sizeOfEtf } from './size-allocation-calculations';

const row = (symbol: string, assetType: 'STOCK' | 'ETF', quantity: number | null) =>
  toHoldingRow({ id: 1, symbol, name: symbol, assetType, quantity, averageCost: 10 } as StockHolding, undefined);

const facts = (marketCap: number) => ({ marketCap, beta: null, week52High: null, week52Low: null });

describe('company sizes', () => {
  it('uses the limits of each market', () => {
    expect([10e9, 9.9e9, 1.9e9].map((value) => sizeOfCompany('US', value))).toEqual(['LARGE', 'MID', 'SMALL']);
    expect([1.06e12, 3.4e11, 3e11].map((value) => sizeOfCompany('India', value))).toEqual(['LARGE', 'MID', 'SMALL']);
  });

  it('reads the size of an ETF from its types, and none from a theme', () => {
    expect(sizeOfEtf(['S&P 500', 'ESG'])).toBe('LARGE');
    expect(sizeOfEtf(['Mid Cap Growth / Value'])).toBe('MID');
    expect(sizeOfEtf(['Micro Cap'])).toBe('SMALL');
    expect(sizeOfEtf(['Large Cap Growth', 'Mid Cap'])).toBeNull();
    expect(sizeOfEtf(['Uranium / Nuclear'])).toBeNull();
    expect(sizeOfEtf([])).toBeNull();
  });

  it('knows the types that hold no companies', () => {
    for (const type of ['Gold', 'Silver', 'T-Bills / Ultra-Short / Cash', 'Government Bonds (G-Sec / Gilt)', 'Long-Term Treasury']) {
      expect(sizeOfEtf([type])).toBe('NONE');
    }
    expect(sizeOfEtf(['Gold & Silver Miners'])).toBeNull();
  });

  it('shares the total out by size, with a pick only where the size is unknown', () => {
    const rows = [row('BIG', 'STOCK', 4), row('SPY', 'ETF', 2), row('THEME', 'ETF', 3), row('NEW', 'STOCK', 1), row('NONE', 'STOCK', null)];

    const { total, slices, leftOut } = allocateBySize('US', rows, 'invested', {
      facts: new Map([
        ['BIG', facts(50e9)],
        // The size of the fund, which says nothing about its companies.
        ['THEME', facts(1e8)],
      ]),
      etfTypes: new Map([['SPY', ['S&P 500']]]),
      etfSplits: new Map(),
      picked: { THEME: 'MID', BIG: 'SMALL' },
    });

    expect(total).toBe(100);
    expect(leftOut).toEqual(['NONE']);
    expect(slices.map(({ size, share }) => [size, share])).toEqual([
      ['LARGE', 60],
      ['MID', 30],
      ['SMALL', 0],
      [null, 10],
    ]);
    expect(slices.flatMap(({ holdings }) => holdings.filter(({ isPicked }) => isPicked).map(({ symbol }) => symbol))).toEqual([
      'THEME',
      'NEW',
    ]);
  });

  it('counts an ETF for the sizes of the companies in it, but not a gold trust', () => {
    const sizes = new Map<SizeGroup | null, number>([
      ['LARGE', 70],
      [null, 30],
    ]);
    const split = { sizes, sectors: new Map() };

    const { slices } = allocateBySize('US', [row('THEME', 'ETF', 9), row('GOLD', 'ETF', 1)], 'invested', {
      facts: new Map(),
      etfTypes: new Map([['GOLD', ['Gold']]]),
      etfSplits: new Map([
        ['THEME', split],
        ['GOLD', split],
      ]),
      picked: { THEME: 'SMALL' },
    });

    expect(slices.map(({ size, amount }) => [size, amount])).toEqual([
      ['LARGE', 63],
      ['MID', 0],
      ['SMALL', 0],
      ['NONE', 10],
      [null, 27],
    ]);
    expect(slices.at(-1)?.holdings[0].isPicked).toBe(false);
  });
});
