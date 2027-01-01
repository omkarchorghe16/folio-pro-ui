import { MfFundDetail, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { toEntry } from '../../mutual-funds/mf-entry';
import { toPositions } from './fund-calculations';
import { FundPair } from './fund-overlap';
import { Pattern } from '../patterns/pattern';
import { fundPatterns } from './fund-patterns';
import { applySales } from './fund-sales';

const TODAY = '2026-12-24';
interface Facts {
  category?: string;
  group?: string;
  own?: number;
  average?: number | null;
  exitLoad?: string;
  house?: string;
}
const fund = (
  schemeCode: string,
  { category = 'equity-flexi-cap', group = 'Equity', own = 12, average = 12, exitLoad, house = 'House A' }: Facts = {},
) =>
  [
    schemeCode,
    {
      schemeCode,
      name: `Fund ${schemeCode}`,
      category: { key: category, group, name: category },
      amc: { name: house },
      nav: 20,
      navDate: TODAY,
      expenseRatio: 0.5,
      exitLoad: exitLoad ?? 'Nil',
      returns: { return3y: average === null ? null : own, categoryReturn3y: average, return1y: 5, categoryReturn1y: 9 },
      plans: [{ planType: 'Regular', nav: 20, navDate: TODAY, expenseRatio: 1.5, return3y: own - 1 }],
      holdings: [],
      sectorAllocation: [],
    } as unknown as MfFundDetail,
  ] as const;
const bought = (id: number, schemeCode: string, purchaseDate: string | null, planType: 'DIRECT' | 'REGULAR' = 'DIRECT') =>
  toEntry({ id, userId: 1, schemeCode, fundName: `Fund ${schemeCode}`, planType, purchaseDate, amount: 1000, units: 100 }, null, TODAY);
const sale = (id: number, schemeCode: string, saleDate: string, units: number, amount: number): MfSale => ({
  id,
  userId: 1,
  schemeCode,
  fundName: `Fund ${schemeCode}`,
  planType: 'DIRECT',
  saleDate,
  units,
  amount,
});
const find = (
  title: string,
  entries: ReturnType<typeof bought>[],
  sales: MfSale[],
  funds: (readonly [string, MfFundDetail])[],
  pairs: FundPair[] = [],
): Pattern => {
  const byCode = new Map(funds);
  const { held, sold } = applySales(entries, sales, TODAY);
  const patterns = fundPatterns({
    positions: toPositions(held, byCode),
    sold,
    funds: byCode,
    pairs,
    money: (amount) => `₹${Math.round(amount)}`,
  });
  return patterns.find((pattern) => pattern.title === title)!;
};

describe('mutual fund patterns', () => {
  it('tells what sold units would be worth now', () => {
    const entries = [bought(1, '1', '2024-01-10')];
    const pattern = (amount: number, day = '2026-01-10') => find('Sold too early?', entries, [sale(1, '1', day, 50, amount)], [fund('1')]);

    // 50 units are worth 1,000 now.
    expect(pattern(800)).toMatchObject({ tone: 'watch', finding: 'Units you sold would be worth ₹200 more now.' });
    expect(pattern(800).rows[0]).toMatchObject({ value: '−₹200', sign: -200 });
    expect(pattern(980)).toMatchObject({ tone: 'fine', finding: 'What you sold has hardly gained since.' });
    expect(pattern(1100)).toMatchObject({ tone: 'fine', finding: 'What you sold is worth ₹100 less now.' });
    expect(pattern(800, TODAY).tone).toBe('unknown');
    expect(find('Sold too early?', entries, [], [fund('1')]).finding).toBe('You have not sold a fund yet.');
  });

  it('compares each fund with the average of its category, over three years when known', () => {
    const entries = ['1', '2', '3', '4'].map((code, place) => bought(place, code, null, code === '4' ? 'REGULAR' : 'DIRECT'));
    const pattern = find(
      'Against similar funds',
      entries,
      [],
      [
        fund('1', { own: 10, average: 12 }),
        fund('2', { average: null }),
        fund('3', { own: 2, average: 12, category: 'equity-thematic' }),
        // Its Regular plan returned 11.5%, half a point behind.
        fund('4', { own: 12.5, average: 12 }),
      ],
    );

    // Fund 2 by its one year; the thematic fund is shown and not counted.
    expect(pattern).toMatchObject({ tone: 'watch', finding: '2 of 3 funds returned less than the average of their category.' });
    expect(pattern.rows.map(({ name, value, sign }) => [name, value, Math.sign(sign)])).toEqual([
      ['Fund 3', '-10.00 points', 0],
      ['Fund 2', '-4.00 points', -1],
      ['Fund 1', '-2.00 points', -1],
      ['Fund 4', '-0.50 points', 0],
    ]);
  });

  it('finds units sold within a year, with the exit load, but not of debt funds', () => {
    const entries = [bought(1, '1', '2024-01-10'), bought(2, '1', '2025-06-10'), bought(3, '2', '2026-06-10')];
    const funds = [fund('1', { exitLoad: 'Exit load of 1% within 1 year.' }), fund('2', { group: 'Debt', category: 'debt-liquid' })];
    const debt = sale(2, '2', '2026-07-10', 100, 1000);

    const pattern = find('Short holds', entries, [sale(1, '1', '2026-06-10', 200, 4000), debt], funds);
    // The second half of the units is sold on the last day of its first year.
    expect(pattern).toMatchObject({ tone: 'watch', finding: '1 of 1 sale included units held for a year or less.' });
    expect(pattern.rows).toHaveLength(1);
    expect(pattern.rows[0]).toMatchObject({ value: '₹2000' });
    expect(pattern.rows[0].detail).toContain('Exit load of 1%');
    expect(find('Short holds', entries, [sale(1, '1', '2026-06-11', 200, 4000)], funds).tone).toBe('fine');
    expect(find('Short holds', entries, [debt], funds).tone).toBe('unknown');
  });

  it('finds several funds of one category and funds with mostly the same companies', () => {
    const pair = { key: '1-2', first: 'Fund 1', second: 'Fund 2', overlap: 62, companies: [] };
    const entries = [bought(1, '1', null), bought(2, '2', null), bought(3, '3', null)];
    const themes = [fund('2', { category: 'equity-thematic' }), fund('3', { category: 'equity-thematic' })];
    const title = 'Too much of the same';

    const crowded = find(
      title,
      entries,
      [],
      [fund('1'), fund('2'), fund('3', { category: 'equity-mid-cap' })],
      [pair, { ...pair, key: 'x', overlap: 49 }],
    );
    expect(crowded.finding).toBe('You have 1 category with more than one fund and 1 pair of funds with mostly the same companies.');
    expect(crowded.rows.map(({ detail, value }) => [detail, value])).toEqual([
      ['Fund 1, Fund 2', '2 funds'],
      ['and Fund 2', '62.00% the same'],
    ]);
    expect(find(title, entries, [], [fund('1'), ...themes]).tone).toBe('fine');
    expect(find(title, [bought(1, '1', null), bought(2, '1', null, 'REGULAR')], [], [fund('1')]).tone).toBe('unknown');
  });

  it('turns expense ratios into rupees a year, and shows what a Regular plan adds', () => {
    const direct = bought(1, '1', null);

    // 2,000 worth each: 0.5% and 1.5%.
    expect(find('Yearly cost', [direct], [], [fund('1')])).toMatchObject({
      tone: 'fine',
      finding: 'About ₹10 a year, 0.50% of the value.',
    });
    const both = find('Yearly cost', [direct, bought(2, '1', null, 'REGULAR'), bought(3, '9', null)], [], [fund('1')]);
    expect(both).toMatchObject({ tone: 'watch', finding: 'About ₹40 a year, 1.00% of the value. ₹20 of it is for Regular plans.' });
    expect(both.rows[0].detail).toBe('1.50% of ₹2000. The Direct plan would cost ₹20 less');
    expect(both.note).toContain('not known: 1 fund.');
    expect(find('Yearly cost', [], [], []).tone).toBe('unknown');
  });

  it('finds most of the money with one fund house, and funds too small to matter', () => {
    const entries = ['1', '2', '3', '4', '5'].map((code, place) => bought(place, code, null));
    const funds = ['1', '2', '3', '4', '5'].map((code) => fund(code, { house: code === '5' ? 'House B' : 'House A' }));

    const house = find('All with one fund house', entries, [], funds);
    expect(house).toMatchObject({ tone: 'watch', finding: 'House A manages 80.00% of your fund money.' });
    expect(house.rows.map(({ name, detail }) => [name, detail])).toEqual([
      ['House A', '4 funds, ₹8000'],
      ['House B', '1 fund, ₹2000'],
    ]);
    expect(find('All with one fund house', entries.slice(0, 1), [], funds).tone).toBe('unknown');
    expect(find('Too small to matter', entries, [], funds).tone).toBe('fine');
    expect(find('Winners sold, losers kept?', entries, [], funds).tone).toBe('fine');
  });
});
