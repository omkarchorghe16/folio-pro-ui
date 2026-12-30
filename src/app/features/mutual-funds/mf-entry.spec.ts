import { MfInstalment, MfPurchase } from '../../core/mutual-funds/mutual-fund.models';
import { entryLabel, instalmentQuery, toEntry } from './mf-entry';

const TODAY = '2026-04-10';
const base: MfPurchase = { id: 1, userId: 7, schemeCode: '100001', fundName: 'Sample', planType: 'DIRECT' };
const sip: MfPurchase = { ...base, investmentType: 'SIP', purchaseDate: '2026-01-05', sipAmount: 1000 };
const bought = (date: string, units: number, amount = 1000): MfInstalment => ({ date, navDate: date, nav: amount / units, amount, units });
const months = [bought('2026-01-05', 100), bought('2026-02-05', 50), bought('2026-03-05', 40), bought('2026-04-05', 25)];

describe('mutual fund entries', () => {
  it('adds up the instalments of a running SIP', () => {
    expect(toEntry(sip, months, TODAY)).toMatchObject({
      invested: 4000,
      units: 215,
      valuedInvested: 4000,
      isEstimated: true,
      countedUntil: '2026-04-05',
    });
    expect(toEntry(sip, months, TODAY).lots).toHaveLength(4);
  });

  it('takes the totals of a statement and adds only the later months', () => {
    const entry = toEntry({ ...sip, amount: 2100, units: 160, totalsDate: '2026-02-20' }, months, TODAY);

    expect(entry).toMatchObject({ invested: 4100, units: 225, valuedInvested: 4100 });
    // The stated amount is spread over the months in which it was paid.
    expect(entry.lots.map(({ amount }) => amount)).toEqual([1050, 1050, 1000, 1000]);
    expect(entry.lots.map(({ units }) => Math.round(units))).toEqual([107, 53, 40, 25]);
  });

  it('works out the missing one of amount and units from the average price of those months', () => {
    expect(toEntry({ ...sip, amount: 1000, totalsDate: '2026-02-20' }, months.slice(0, 2), TODAY).units).toBe(75);
    expect(toEntry({ ...sip, units: 300, totalsDate: '2026-02-20' }, months.slice(0, 2), TODAY).invested).toBe(4000);
  });

  it('goes on from the day of the totals when the start is not known', () => {
    const entry: MfPurchase = { ...sip, purchaseDate: null, amount: 9000, units: 600, totalsDate: '2026-03-05' };

    expect(instalmentQuery(entry)).toMatchObject({ startDate: '2026-03-05', amount: 1000, endDate: null });
    // The instalment of 5 March is part of the totals.
    expect(toEntry(entry, months.slice(2), TODAY)).toMatchObject({
      invested: 10000,
      units: 625,
      lots: [{ date: null, amount: 9000, units: 600 }, { date: '2026-04-05' }],
    });
  });

  it('still knows what was invested when past NAVs cannot be read', () => {
    expect(toEntry({ ...sip, purchaseDate: '2026-01-31' }, null, TODAY)).toMatchObject({ invested: 3000, units: null, valuedInvested: 0 });
    expect(toEntry({ ...sip, sipEndDate: '2026-02-05' }, null, TODAY).invested).toBe(2000);
    expect(toEntry({ ...sip, amount: 2000, units: 150, totalsDate: '2026-02-20' }, null, TODAY)).toMatchObject({
      invested: 4000,
      units: 150,
      valuedInvested: 2000,
    });
  });

  it('values a lump sum with its own units, or those of the NAV of its day', () => {
    const lump: MfPurchase = { ...base, amount: 5000, purchaseDate: '2026-01-05' };

    expect(instalmentQuery(lump)).toMatchObject({ startDate: '2026-01-05', endDate: '2026-01-05', amount: 5000 });
    expect(toEntry(lump, [bought('2026-01-05', 500, 5000)], TODAY)).toMatchObject({ units: 500, isEstimated: true });
    expect(instalmentQuery({ ...lump, units: 490 })).toBeNull();
    expect(toEntry({ ...lump, units: 490 }, null, TODAY)).toMatchObject({ units: 490, isEstimated: false });
    expect(instalmentQuery({ ...lump, purchaseDate: null })).toBeNull();
    expect(toEntry({ ...lump, purchaseDate: null }, null, TODAY)).toMatchObject({ invested: 5000, units: null, valuedInvested: 0 });
  });

  it('names an entry', () => {
    const money = (amount: number): string => `₹${amount}`;

    expect(entryLabel(sip, TODAY, money)).toMatch(/^SIP of ₹1000 a month since .*2026$/);
    expect(entryLabel({ ...sip, sipEndDate: '2026-02-05' }, TODAY, money)).toContain(' until ');
    expect(entryLabel({ ...base, investmentType: 'LUMP_SUM', amount: 900 }, TODAY, money)).toBe('Lump sum of ₹900');
  });
});
