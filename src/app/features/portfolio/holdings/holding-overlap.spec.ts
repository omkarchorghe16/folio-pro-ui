import { EtfHoldings } from '../../../core/market/etf-holdings.service';
import { StockHolding } from '../../../core/portfolio/stock-holdings.models';
import { toHoldingRow } from '../../dashboard/holding-calculations';
import { basketPairs, companiesHeldTwice } from '../mutual-funds/fund-overlap';
import { sliceByKind, sliceBySectorOf, toBaskets, usCompanyKey } from './holding-overlap';

const row = (symbol: string, assetType: 'STOCK' | 'ETF', value: number | null, name = symbol, sector: string | null = null) =>
  toHoldingRow(
    { id: 1, userId: 1, country: 'US', currency: 'USD', symbol, name, assetType, quantity: 1, averageCost: 1, sector } as StockHolding,
    value === null ? undefined : { symbol, price: value, dayChangePercent: null, asOf: null },
  );
const etf = (symbol: string, companies: [name: string, ids: string[], weightPercent: number][]): EtfHoldings => ({
  symbol,
  status: 'READY',
  companies: companies.map(([name, ids, weightPercent]) => ({ name, ids, weightPercent })),
});

const ROWS = [
  row('ONE', 'ETF', 1000),
  row('TWO', 'ETF', 500),
  row('SILVER', 'ETF', 100),
  row('CHIP', 'STOCK', 400, 'Chip Makers, Inc. - Class A Common Stock', 'Technology'),
];
const ETFS = [
  etf('ONE', [
    ['CHIP MAKERS INC', ['LEI:A', 'CUSIP:1'], 10],
    ['Chip Makers Inc Class C', ['LEI:A'], 5],
    ['Robots Ltd', ['CUSIP:2'], 20],
    ['Only Here', [], 65],
  ]),
  etf('TWO', [
    ['Robot Systems', ['CUSIP:2', 'LEI:B'], 30],
    ['Chip Makers', ['CUSIP:1'], 8],
  ]),
  etf('SILVER', []),
  etf('NOT-HELD', [['Robots Ltd', ['CUSIP:2'], 50]]),
];

describe('overlap of US holdings', () => {
  it('reads one company from its different names', () => {
    expect(usCompanyKey('Alphabet Inc. - Class A Common Stock')).toBe(usCompanyKey('ALPHABET INC'));
    expect(usCompanyKey('Boeing Co/The')).toBe(usCompanyKey('Boeing Company (The) Common Stock'));
    expect(usCompanyKey('IonQ, Inc. Common Stock')).toBe('ionq');
    expect(usCompanyKey('Applied Materials')).not.toBe(usCompanyKey('Applied Digital Corp'));
  });

  it('finds what two ETFs have in common, by id even when the names differ', () => {
    const [pair, ...others] = basketPairs(toBaskets(ROWS, ETFS).baskets);

    expect(others).toEqual([]);
    expect(pair).toMatchObject({ first: 'ONE', second: 'TWO', overlap: 28 });
    expect(pair.companies.map(({ name, common }) => [name, common])).toEqual([
      ['Robots Ltd', 20],
      ['CHIP MAKERS INC', 8],
    ]);
  });

  it('adds up a company held as own shares and through ETFs', () => {
    const { baskets, own } = toBaskets(ROWS, ETFS);
    const [first, second] = companiesHeldTwice(baskets, own);

    // 400 own + 15% of 1000 + 8% of 500; of 1,900 that is looked at.
    expect(first).toMatchObject({ name: 'Chip Makers, Inc.', amount: 590 });
    expect(first.funds.map(({ name }) => name)).toEqual(['Your own shares (CHIP)', 'ONE', 'TWO']);
    expect(first.share).toBeCloseTo((590 / 1900) * 100);
    expect(second).toMatchObject({ name: 'Robots Ltd', amount: 350 });
  });

  it('splits by kind and by sector, without what has no value', () => {
    const rows = [...ROWS, row('NOPRICE', 'STOCK', null)];

    expect(sliceByKind(rows, new Map([['ONE', ['Semiconductors', 'Theme']]])).map(({ name, amount }) => [name, amount])).toEqual([
      ['ETF: Semiconductors', 1000],
      ['ETF: type not set', 600],
      ['Stocks', 400],
    ]);
    expect(sliceBySectorOf(rows).map(({ name, share }) => [name, share])).toEqual([
      ['No sector', 80],
      ['Technology', 20],
    ]);
  });
});
