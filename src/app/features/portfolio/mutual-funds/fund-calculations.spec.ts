import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { MfEntry, toEntry } from '../../mutual-funds/mf-entry';
import { heldText, yearlyReturnText } from './fund-yearly-text';
import { NOT_BROKEN_DOWN, displayName, monthlySips, sliceByCategory, sliceBySector, toPositions, totalFunds } from './fund-calculations';

const purchase = (
  id: number,
  schemeCode: string,
  amount: number,
  units?: number,
  planType: 'DIRECT' | 'REGULAR' = 'DIRECT',
  purchaseDate?: string,
): MfEntry =>
  toEntry({ id, userId: 1, schemeCode, fundName: `Fund ${schemeCode}`, planType, purchaseDate, amount, units }, null, '2026-12-24');

const fund = (schemeCode: string, group: string, key: string, name: string, sectors: [string, number][]): [string, MfFundDetail] => [
  schemeCode,
  {
    schemeCode,
    name: `Fund ${schemeCode}`,
    category: { key, group, name },
    nav: 20,
    navDate: '2026-12-24',
    plans: [{ planType: 'Regular', nav: 18, navDate: '2026-12-24' }],
    sectorAllocation: sectors.map(([sector, percent]) => ({ name: sector, percent })),
  } as unknown as MfFundDetail,
];

const funds = new Map([
  fund('1', 'Equity', 'equity-large-cap', 'Large Cap', [
    ['Financial', 60],
    ['Technology', 30],
  ]),
  fund('2', 'Equity', 'equity-small-cap', 'Small Cap', [['Technology', 100]]),
  fund('3', 'Debt', 'debt-liquid', 'Liquid', []),
]);

describe('fund calculations', () => {
  it('adds up the purchases of a fund and values them with the NAV of the plan bought', () => {
    const positions = toPositions([purchase(1, '1', 1000, 60), purchase(2, '1', 500, 20), purchase(3, '1', 900, 50, 'REGULAR')], funds);

    expect(
      positions.map(({ key, invested, units, nav, currentValue, profit }) => [key, invested, units, nav, currentValue, profit]),
    ).toEqual([
      ['1-DIRECT', 1500, 80, 20, 1600, 100],
      ['1-REGULAR', 900, 50, 18, 900, 0],
    ]);
    expect(totalFunds(positions)).toMatchObject({ invested: 2400, currentValue: 2500, profit: 100 });
  });

  it('compares value only with the purchases that have units', () => {
    const [position] = toPositions([purchase(1, '1', 1000, 60), purchase(2, '1', 5000)], funds);

    expect(position).toMatchObject({ invested: 6000, valuedInvested: 1000, currentValue: 1200, profit: 200, profitPercent: 20 });
  });

  it('has no value, and not zero, without units or without the fund', () => {
    const positions = toPositions([purchase(1, '1', 1000), purchase(2, '9', 500, 10)], funds);

    expect(positions.map((position) => position.currentValue)).toEqual([null, null]);
    expect(totalFunds(positions)).toMatchObject({ invested: 1500, currentValue: null, profit: null, profitPercent: null });
  });

  it('splits by category and the sectors inside the funds', () => {
    const positions = toPositions(
      // 1000, 600 and 400 at the NAV of 20, whatever was paid. The last has no units, so no value.
      [purchase(1, '1', 100, 50), purchase(2, '2', 900, 30), purchase(3, '3', 400, 20), purchase(4, '2', 700, undefined, 'REGULAR')],
      funds,
    );
    const shares = (slices: { name: string; share: number }[]) => slices.map(({ name, share }) => [name, Math.round(share)]);

    expect(shares(sliceByCategory(positions))).toEqual([
      ['Equity: Large Cap', 50],
      ['Equity: Small Cap', 30],
      ['Debt: Liquid', 20],
    ]);
    // Technology: 30% of 1000 and all of 600. Unexplained: 10% of 1000 and all of 400.
    expect(shares(sliceBySector(positions))).toEqual([
      ['Technology', 45],
      ['Financial', 30],
      [NOT_BROKEN_DOWN, 25],
    ]);
    expect(sliceBySector(positions)[0].funds.map(({ amount }) => amount)).toEqual([600, 300]);
  });

  it('never shows more than the whole when a fund holds more than 100%', () => {
    const borrowed = new Map([
      fund('1', 'Equity', 'equity-flexi-cap', 'Flexi Cap', [
        ['Financial', 90],
        ['Energy', 60],
        ['Futures', -50],
      ]),
    ]);
    const slices = sliceBySector(toPositions([purchase(1, '1', 800, 50)], borrowed));

    expect(slices.map(({ name, amount }) => [name, Math.round(amount)])).toEqual([
      ['Financial', 600],
      ['Energy', 400],
    ]);
  });

  it('gives no yearly return when the date of one purchase is not known', () => {
    const dated = purchase(1, '1', 1000, 60, 'DIRECT', '2024-12-24');

    expect(toPositions([dated], funds)[0].yearlyReturn).toBeCloseTo(9.54, 1);
    expect(toPositions([dated, purchase(2, '1', 500, 20)], funds)[0]).toMatchObject({ yearlyReturn: null, yearlyReturnState: 'NO_DATE' });
  });

  const sipTotals = (id: number, amount: number, units: number): MfEntry =>
    toEntry(
      { ...purchase(id, '1', amount, units).purchase, investmentType: 'SIP', sipAmount: 100, totalsDate: '2026-12-24' },
      null,
      '2026-12-24',
    );

  it('estimates the yearly return of a SIP without a start date from its totals and monthly amount', () => {
    const [position] = toPositions([sipTotals(1, 2400, 150)], funds);

    // 24 months of 100 became 3,000: about 23% a year, as a spreadsheet's XIRR gives for these dates.
    expect(position.yearlyReturnState).toBe('ESTIMATED');
    expect(position.yearlyReturn).toBeGreaterThan(20);
    expect(position.yearlyReturn).toBeLessThan(30);
    expect(toPositions([sipTotals(1, 1200, 70)], funds)[0]).toMatchObject({ yearlyReturn: null, yearlyReturnState: 'SHORT' });
  });

  it('asks to check a date before the fund began, and leaves that fund out of the total', () => {
    const young = new Map(funds);
    young.set('2', { ...funds.get('2')!, launchDate: '2025-12-05' });
    const good = purchase(1, '1', 1000, 60, 'DIRECT', '2024-12-24');
    const positions = toPositions([good, purchase(2, '2', 900, 60, 'DIRECT', '2021-01-01')], young);

    expect(positions[1]).toMatchObject({ yearlyReturn: null, yearlyReturnState: 'WRONG_DATE' });
    expect(totalFunds(positions)).toMatchObject({ yearlyReturnState: 'KNOWN', withoutYearlyReturn: ['Fund 2'] });
    expect(totalFunds(positions).yearlyReturn).toBeCloseTo(9.54, 1);
    // Units bought in the first offer, some weeks before.
    expect(toPositions([purchase(2, '2', 900, 60, 'DIRECT', '2025-11-20')], young)[0].yearlyReturnState).toBe('KNOWN');
  });

  it('says how long a fund is held, and leaves a fund under a year out of the total yearly return', () => {
    const old = purchase(1, '1', 1000, 60, 'DIRECT', '2024-12-24');
    const young = purchase(2, '2', 900, 60, 'DIRECT', '2026-06-24');
    const positions = toPositions([old, young], funds);

    expect(positions.map(heldText)).toEqual(['2 years', '6 months']);
    expect(positions[1].yearlyReturnState).toBe('SHORT');
    expect(yearlyReturnText(positions[1])).toMatch(/^[+-][\d.]+% so far$/);
    const totals = totalFunds(positions);
    expect(totals.yearlyReturn).toBeCloseTo(positions[0].yearlyReturn!, 6);
    expect(totals.underOneYear).toEqual(['Fund 2']);
    // With young funds only, the total is the profit so far as well.
    expect(totalFunds([positions[1]])).toMatchObject({ yearlyReturnState: 'SHORT', underOneYear: [] });
    expect(toPositions([sipTotals(3, 2900, 100)], funds).map(heldText)).toEqual(['≈ 2 yr 4 mo']);
    expect(toPositions([purchase(1, '1', 1000, 60)], funds).map(heldText)).toEqual(['Not known']);
  });

  it('leaves the plan out of a name in the cards', () => {
    expect(displayName({ name: 'Sample ELSS Tax Saver Direct Growth' })).toBe('Sample ELSS Tax Saver');
    expect(displayName({ name: 'Sample Fund - Direct Plan - Growth', planType: 'REGULAR' })).toBe('Sample Fund (Regular)');
    expect(displayName({ name: 'Sample Growth Opportunities Fund' })).toBe('Sample Growth Opportunities Fund');
  });

  it('adds up the running SIPs', () => {
    const sip = (id: number, sipAmount: number, sipEndDate?: string) =>
      toEntry(
        { ...purchase(id, '1', 1).purchase, investmentType: 'SIP', amount: null, purchaseDate: '2026-01-05', sipAmount, sipEndDate },
        [],
        '2026-12-24',
      );

    expect(monthlySips([sip(1, 5000), sip(2, 2000), sip(3, 900, '2026-06-05'), purchase(4, '1', 1000)], '2026-12-24')).toBe(7000);
  });
});
