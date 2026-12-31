import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { FundPosition } from './fund-calculations';
import { fundSizes, sizesOf } from './fund-sizes';

type Holding = [weightPercent: number, companyMarketCapCrore: number | null, instrumentName?: string];

const fund = (holdings: Holding[]): MfFundDetail =>
  ({
    holdings: holdings.map(([weightPercent, companyMarketCapCrore, instrumentName = 'Equity']) => ({
      companyName: 'Sample',
      weightPercent,
      companyMarketCapCrore,
      instrumentName,
    })),
  }) as unknown as MfFundDetail;

const position = (key: string, invested: number, holdings: Holding[]): FundPosition =>
  ({
    key,
    name: `Fund ${key} Direct Growth`,
    planType: 'DIRECT',
    invested,
    currentValue: null,
    fund: fund(holdings),
  }) as unknown as FundPosition;

describe('fund sizes', () => {
  it('sorts the companies of a fund by the size limits of the stocks', () => {
    const sizes = sizesOf(
      fund([
        [40, 106_000],
        [20, 105_999],
        [10, 33_600],
        [15, 33_599],
        [5, null],
        [4, null, 'Foreign - Equity'],
        [3, null, 'Treasury Bills'],
        [-2, 200_000, 'Futures'],
      ]),
    );

    expect([...sizes]).toEqual([
      ['LARGE', 40],
      ['MID', 30],
      ['SMALL', 15],
      ['UNKNOWN', 5],
      ['FOREIGN', 4],
      ['REST', 6],
    ]);
  });

  it('puts all funds together by the money in each', () => {
    const { all, funds } = fundSizes([position('1', 3000, [[100, 200_000]]), position('2', 1000, [[80, 1000]])], 'invested');

    expect(all?.shares).toEqual([
      { size: 'LARGE', percent: 75 },
      { size: 'MID', percent: 0 },
      { size: 'SMALL', percent: 20 },
      { size: 'REST', percent: 5 },
    ]);
    expect(funds.map(({ name }) => name)).toEqual(['Fund 1', 'Fund 2']);
  });

  it('says nothing about a fund without published holdings, and never more than the whole', () => {
    expect(fundSizes([position('1', 1000, [])], 'invested')).toMatchObject({ all: null, funds: [{ shares: [] }] });
    expect(
      sizesOf(
        fund([
          [90, 200_000],
          [60, 1000],
        ]),
      ).get('LARGE'),
    ).toBe(60);
  });
});
