import { INDEX_SYMBOL, StockHistory, WeekClose } from '../../../core/market/stock-history.service';

/** A closing price belongs to the end of its week, which is this many days after the day it is listed under. */
const WEEK_END_DAYS = 4;
const DAY_MS = 86_400_000;

export const PERIODS = [
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
  { months: 12, label: '1 year' },
] as const;

export interface HeldShares {
  symbol: string;
  quantity: number;
}

/** Change since the start of the period, in percent. */
export interface ComparisonPoint {
  date: string;
  holdings: number;
  index: number;
}

export interface HoldingReturn {
  symbol: string;
  percent: number;
  /** Percentage points above (or below) the index. */
  ahead: number;
}

export interface MarketComparison {
  points: ComparisonPoint[];
  holdings: number;
  index: number;
  /** Best first. */
  returns: HoldingReturn[];
  /** Without a price at the start of the period, such as a company listed later. */
  leftOut: string[];
}

/**
 * How today's shares did against the index, as if all of them were held for the whole period. Null without prices of the index
 * or of any holding.
 */
export function compareWithMarket(
  held: readonly HeldShares[],
  histories: ReadonlyMap<string, StockHistory>,
  months: number,
  today: Date,
): MarketComparison | null {
  const index = histories.get(INDEX_SYMBOL)?.closes ?? [];
  const from = startDay(today, months);
  const weeks = index.slice(Math.max(0, lastAtOrBefore(index, from)));
  if (weeks.length < 2) {
    return null;
  }
  const lines = held.map(({ symbol, quantity }) => {
    const closes = histories.get(symbol)?.closes ?? [];
    const values = weeks.map(({ date }) => closes[lastAtOrBefore(closes, date)]?.close ?? null);
    return { symbol, values: values.map((close) => (close === null ? null : close * quantity)) };
  });
  const complete = lines.filter((line): line is { symbol: string; values: number[] } => !!line.values[0] && !line.values.includes(null));
  if (!complete.length) {
    return null;
  }
  const totals = weeks.map((_, week) => complete.reduce((sum, { values }) => sum + values[week], 0));
  const points = weeks.map(({ date, close }, week) => ({
    date,
    holdings: changePercent(totals[0], totals[week]),
    index: changePercent(weeks[0].close, close),
  }));
  const last = points[points.length - 1];
  return {
    points,
    holdings: last.holdings,
    index: last.index,
    returns: complete
      .map(({ symbol, values }) => {
        const percent = changePercent(values[0], values[values.length - 1]);
        return { symbol, percent, ahead: percent - last.index };
      })
      .sort((first, second) => second.percent - first.percent),
    leftOut: lines.filter((line) => !complete.some(({ symbol }) => symbol === line.symbol)).map(({ symbol }) => symbol),
  };
}

/** The day whose listed week had ended by the day so many months ago. */
function startDay(today: Date, months: number): string {
  const day = new Date(Date.UTC(today.getFullYear(), today.getMonth() - months, 1));
  const lastOfMonth = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();
  day.setUTCDate(Math.min(today.getDate(), lastOfMonth));
  return new Date(day.getTime() - WEEK_END_DAYS * DAY_MS).toISOString().slice(0, 10);
}

/** -1 when every price is later. */
function lastAtOrBefore(closes: readonly WeekClose[], date: string): number {
  const later = closes.findIndex((close) => close.date > date);
  return (later === -1 ? closes.length : later) - 1;
}

function changePercent(from: number, to: number): number {
  return (to / from - 1) * 100;
}
