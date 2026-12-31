import { MfFundDetail, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { reviewSale, reviewSales } from './fund-sale-review';

const fund = (nav: number | null, navDate = '2026-12-24'): MfFundDetail => ({ nav, navDate, plans: [] }) as unknown as MfFundDetail;
const sale = (schemeCode: string, amount: number, saleDate = '2026-06-24'): MfSale =>
  ({ id: 1, schemeCode, planType: 'DIRECT', units: 100, amount, saleDate }) as MfSale;

describe('fund sale review', () => {
  it('judges a sale by what the same units would be worth now', () => {
    expect(reviewSale(sale('1', 1000), fund(12))).toEqual({
      verdict: 'early',
      worth: 1200,
      navDate: '2026-12-24',
      change: 200,
      changePercent: 20,
    });
    expect(reviewSale(sale('1', 1000), fund(8))).toMatchObject({ verdict: 'good', change: -200, changePercent: -20 });
    expect(reviewSale(sale('1', 1000), fund(10.5)).verdict).toBe('same');
    expect(reviewSale(sale('1', 1000), fund(9.5)).verdict).toBe('same');
  });

  it('waits for a NAV after the sale, and does not guess for a fund it cannot read', () => {
    expect(reviewSale(sale('1', 1000, '2026-12-24'), fund(12))).toMatchObject({ verdict: 'new', worth: null });
    expect(reviewSale(sale('1', 1000), undefined).verdict).toBe('unknown');
    expect(reviewSale(sale('1', 1000), fund(null)).verdict).toBe('unknown');
  });

  it('puts the sales with a later NAV together', () => {
    const funds = new Map([
      ['1', fund(12)],
      ['2', fund(5, '2026-12-23')],
    ]);
    const all = [sale('1', 1000), sale('2', 1000), sale('1', 1200, '2026-12-24'), sale('3', 900)];

    expect(reviewSales(all, funds)).toEqual({
      verdict: 'good',
      worth: 1700,
      navDate: '2026-12-24',
      change: -300,
      changePercent: -15,
      followed: 2,
    });
    expect(reviewSales([], funds)).toMatchObject({ verdict: 'unknown', worth: null, followed: 0 });
  });
});
