/** Was it good to sell? Compares what a sale brought in with what the same units would be worth now. */
import { MfFundDetail, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { BadgeTone } from '../../../shared/ui/badge.component';
import { planNav } from '../../mutual-funds/mf-view';

/** good: they would be worth less now. early: more. new: no NAV after the sale yet. unknown: the fund could not be read. */
export type SaleVerdict = 'good' | 'early' | 'same' | 'new' | 'unknown';

export const VERDICTS: Readonly<Record<SaleVerdict, { text: string; tone: BadgeTone }>> = {
  good: { text: 'Good sale', tone: 'positive' },
  early: { text: 'Sold too early', tone: 'warning' },
  same: { text: 'About the same', tone: 'neutral' },
  new: { text: 'Too soon to say', tone: 'neutral' },
  unknown: { text: 'Not known', tone: 'neutral' },
};

/** Percent; a smaller change since the sale says nothing. */
export const NOTABLE_CHANGE = 5;

export interface SaleReview {
  verdict: SaleVerdict;
  /** What the sold units would be worth now, and the day of that NAV; null without a NAV after the sale. */
  worth: number | null;
  navDate: string | null;
  /** worth less what was received: above 0, keeping them would have paid more. */
  change: number | null;
  changePercent: number | null;
}

export function reviewSale(sale: MfSale, fund: MfFundDetail | undefined): SaleReview {
  const latest = fund && planNav(fund, sale.planType);
  if (!latest?.navDate || latest.navDate <= sale.saleDate) {
    return { verdict: latest ? 'new' : 'unknown', worth: null, navDate: null, change: null, changePercent: null };
  }
  return reviewWorth(sale.units * latest.nav, sale.amount, latest.navDate);
}

/** All sales that have a NAV after them, together. */
export function reviewSales(sales: readonly MfSale[], funds: ReadonlyMap<string, MfFundDetail>): SaleReview & { followed: number } {
  let [worth, received, followed] = [0, 0, 0];
  let navDate = '';
  for (const sale of sales) {
    const one = reviewSale(sale, funds.get(sale.schemeCode));
    if (one.worth !== null && one.navDate) {
      worth += one.worth;
      received += sale.amount;
      followed++;
      navDate = one.navDate > navDate ? one.navDate : navDate;
    }
  }
  return followed
    ? { ...reviewWorth(worth, received, navDate), followed }
    : { verdict: 'unknown', worth: null, navDate: null, change: null, changePercent: null, followed };
}

/** navDate: the day of the price that `worth` comes from. */
export function reviewWorth(worth: number, received: number, navDate: string): SaleReview {
  const change = worth - received;
  const changePercent = (change / received) * 100;
  const verdict = changePercent > NOTABLE_CHANGE ? 'early' : changePercent < -NOTABLE_CHANGE ? 'good' : 'same';
  return { verdict, worth, navDate, change, changePercent };
}
