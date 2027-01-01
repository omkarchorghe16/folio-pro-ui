import { StockDateKind, StockDates } from '../market/stock-dates.service';
import { StockHolding } from '../portfolio/stock-holdings.models';
import { WatchlistMarket } from '../portfolio/wealth.models';

/** Dates this close are highlighted and counted on the bell. */
export const NEAR_DAYS = 7;
const DAY_MS = 86_400_000;

const KIND_NAMES: Record<StockDateKind, string> = {
  RESULTS: 'Results',
  EX_DIVIDEND: 'Ex-dividend day',
  BONUS: 'Bonus shares',
  SPLIT: 'Share split',
  MEETING: 'Board meeting',
  OTHER: 'Company event',
};

/** A coming date of a stock or ETF that is held. */
export interface UpcomingDate {
  /** The same for the same event, so that a seen one stays seen. */
  key: string;
  market: WatchlistMarket;
  symbol: string;
  name: string;
  title: string;
  detail: string | null;
  date: string;
  isExpected: boolean;
  /** 0 is today. */
  daysLeft: number;
  isNear: boolean;
}

/** Soonest first. */
export function upcomingDates(
  market: WatchlistMarket,
  holdings: readonly StockHolding[],
  rows: readonly StockDates[],
  today: Date,
): UpcomingDate[] {
  const names = new Map(holdings.map(({ symbol, name }) => [symbol, name]));
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return rows
    .filter(({ symbol }) => names.has(symbol))
    .flatMap(({ symbol, dates }) =>
      dates.map((one): UpcomingDate => {
        const daysLeft = Math.round((Date.parse(one.date) - start) / DAY_MS);
        return {
          key: `${market}:${symbol}:${one.kind}:${one.date}`,
          market,
          symbol,
          name: names.get(symbol) ?? symbol,
          title: KIND_NAMES[one.kind],
          detail: one.detail ?? null,
          date: one.date,
          isExpected: one.isExpected,
          daysLeft,
          isNear: daysLeft <= NEAR_DAYS,
        };
      }),
    )
    .filter(({ daysLeft }) => daysLeft >= 0)
    .sort(bySoonest);
}

export function bySoonest(first: UpcomingDate, second: UpcomingDate): number {
  return first.daysLeft - second.daysLeft || first.symbol.localeCompare(second.symbol);
}

export function daysLeftText(daysLeft: number): string {
  return daysLeft === 0 ? 'Today' : daysLeft === 1 ? 'Tomorrow' : `In ${daysLeft} days`;
}
