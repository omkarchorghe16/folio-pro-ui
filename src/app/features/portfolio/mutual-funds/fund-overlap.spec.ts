import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { FundPosition } from './fund-calculations';
import { companyKey, fundPairs, fundsWithoutShares, repeatedCompanies } from './fund-overlap';

const position = (
  schemeCode: string,
  invested: number,
  holdings: [string, number, string?][],
  planType: 'DIRECT' | 'REGULAR' = 'DIRECT',
): FundPosition =>
  ({
    key: `${schemeCode}-${planType}`,
    schemeCode,
    planType,
    name: `Fund ${schemeCode}`,
    invested,
    currentValue: null,
    fund: {
      holdings: holdings.map(([companyName, weightPercent, instrumentName = 'Equity']) => ({ companyName, weightPercent, instrumentName })),
    } as unknown as MfFundDetail,
  }) as FundPosition;

const stock = (symbol: string, name: string, invested: number | null, assetType = 'STOCK'): HoldingRow =>
  ({ holding: { symbol, name, assetType }, invested, currentValue: null }) as HoldingRow;

describe('fund overlap', () => {
  it('sees the same company behind different spellings and former names', () => {
    expect(companyKey('Mahindra & Mahindra Ltd')).toBe(companyKey('MAHINDRA AND MAHINDRA LIMITED'));
    expect(companyKey('The Federal Bank Ltd')).toBe(companyKey('Federal Bank Ltd.'));
    expect(companyKey('TVS Motor Company Ltd')).toBe(companyKey('TVS Motor Co. Ltd'));
    expect(companyKey('Zomato Ltd')).toBe(companyKey('Eternal Limited'));
    expect(companyKey('Tata Steel Ltd')).not.toBe(companyKey('Tata Power Company Ltd'));
  });

  it('adds up the smaller weight of every common company', () => {
    const [pair, ...others] = fundPairs([
      position('1', 1000, [
        ['Alpha Ltd', 10],
        ['Beta Ltd', 4],
        ['Gamma Ltd', 5],
      ]),
      position('2', 500, [
        ['Beta Limited', 9],
        ['Alpha Ltd', 6],
      ]),
      position('3', 500, [['Delta Ltd', 9]]),
    ]);

    expect(others).toEqual([]);
    expect(pair).toMatchObject({ first: 'Fund 1', second: 'Fund 2', overlap: 10 });
    expect(pair.companies.map(({ name }) => name)).toEqual(['Alpha Ltd', 'Beta Ltd']);
  });

  it('does not compare the Direct and the Regular plan of one fund', () => {
    const both = [position('1', 1000, [['Alpha Ltd', 10]]), position('1', 500, [['Alpha Ltd', 10]], 'REGULAR')];

    expect(fundPairs(both)).toEqual([]);
    expect(repeatedCompanies(both, [], 'invested')).toEqual([]);
    // Both plans count as one way to hold the company.
    expect(repeatedCompanies(both, [stock('ALPHA', 'Alpha Ltd', 500)], 'invested')[0].funds.map(({ amount }) => amount)).toEqual([
      500, 150,
    ]);
  });

  it('lists companies held through several funds or also directly, with their part of everything', () => {
    const positions = [
      position('1', 1000, [
        ['Alpha Ltd', 10],
        ['Beta Ltd', 20],
        ['Gamma Ltd', 5],
      ]),
      position('2', 500, [['Alpha Ltd', 10]]),
    ];
    const result = repeatedCompanies(positions, [stock('BETA', 'BETA LIMITED', 500), stock('BEES', 'Gamma', 100, 'ETF')], 'invested');

    expect(result.map(({ name, amount, share }) => [name, amount, share])).toEqual([
      ['BETA LIMITED', 700, 35],
      ['Alpha Ltd', 150, 7.5],
    ]);
    expect(result[0].funds.map(({ name }) => name)).toEqual(['Your own shares (BETA)', 'Fund 1']);
  });

  it('keeps an own stock without a quantity, with no amount instead of zero', () => {
    const [company] = repeatedCompanies([position('1', 1000, [['Beta Ltd', 20]])], [stock('BETA', 'Beta Ltd', null)], 'invested');

    expect(company.amount).toBe(200);
    expect(company.funds.at(-1)).toMatchObject({ name: 'Your own shares (BETA)', amount: null, share: null });
  });

  it('counts shares only, not futures, options or bonds', () => {
    const hedged = position('1', 1000, [
      ['Alpha Ltd', 5, 'Futures'],
      ['Alpha Ltd', -5, 'Equity'],
      ['Alpha Ltd', 5, 'Debenture'],
    ]);

    expect(fundPairs([hedged, position('2', 500, [['Alpha Ltd', 9]])])).toEqual([]);
    expect(fundsWithoutShares([hedged])).toEqual(['Fund 1']);
  });
});
