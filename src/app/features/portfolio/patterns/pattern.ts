/** Habits that cost money, found in what the person holds and sold. Facts to look at, not advice. Shared by stocks and funds. */
import { formatShare } from '../../dashboard/dashboard-format';

/** watch: worth a look. fine: nothing stands out. unknown: nothing to judge yet. */
export type PatternTone = 'watch' | 'fine' | 'unknown';

export interface PatternRow {
  key: string;
  name: string;
  detail: string;
  value: string;
  /** Good or bad for the person; 0 is neither. */
  sign: number;
}

export interface Pattern {
  title: string;
  tone: PatternTone;
  finding: string;
  rows: PatternRow[];
  /** How to read it. */
  note: string;
}

/** Something held, by what it cost and is worth now. */
export interface HeldValue {
  key: string;
  name: string;
  cost: number;
  value: number;
}

/** Of one sale; profit is null when the cost is not known. */
export interface SaleResult {
  profit: number | null;
}

/** A smaller loss than this is the usual up and down. */
const LOSS_PERCENT = 10;
const SMALL_PERCENT = 2;
/** With fewer, each one matters by itself. */
const MANY = 5;

/** Selling what rose and keeping what fell, which is the more comfortable choice. */
export function winnersSoldLosersKept(
  held: readonly HeldValue[],
  sales: readonly SaleResult[],
  money: (amount: number) => string,
): Pattern {
  const known = sales.flatMap(({ profit }) => profit ?? []);
  const won = known.filter((profit) => profit > 0).length;
  const losers = held
    .filter(({ cost }) => cost > 0)
    .map((one) => ({ ...one, loss: one.cost - one.value, percent: ((one.cost - one.value) / one.cost) * 100 }))
    .filter(({ percent }) => percent >= LOSS_PERCENT)
    .sort((first, second) => second.loss - first.loss);
  const soldText = known.length ? ` ${won} of your ${known.length} ${plural(known.length, 'sale')} made a profit.` : '';
  return {
    title: 'Winners sold, losers kept?',
    tone: !held.length ? 'unknown' : losers.length ? 'watch' : 'fine',
    finding: !held.length
      ? 'Nothing with a value yet.'
      : losers.length
        ? `${losers.length} of ${held.length} you hold ${losers.length === 1 ? 'is' : 'are'} at least ${LOSS_PERCENT}% below the cost.${soldText}`
        : `Nothing you hold is ${LOSS_PERCENT}% or more below its cost.${soldText}`,
    rows: losers.map(({ key, name, cost, value, loss, percent }) => ({
      key,
      name,
      detail: `Cost ${money(cost)}, worth ${money(value)}. It has to rise ${value > 0 ? formatShare((loss / value) * 100) : 'a lot'} to get back to the cost`,
      value: `−${formatShare(percent)}`,
      sign: -1,
    })),
    note: 'Many people sell what rose and wait for what fell to come back. Ask of each one: would you buy it today at this price?',
  };
}

/** Holdings so small that even a doubling hardly changes the whole. */
export function smallPositions(held: readonly HeldValue[], what: string, money: (amount: number) => string): Pattern {
  const total = sum(held, ({ value }) => value);
  const small = held
    .map((one) => ({ ...one, share: total ? (one.value / total) * 100 : 0 }))
    .filter(({ share }) => share < SMALL_PERCENT)
    .sort((first, second) => first.share - second.share);
  const isJudged = held.length >= MANY && total > 0;
  const together = sum(small, ({ share }) => share);
  return {
    title: 'Too small to matter',
    tone: !isJudged ? 'unknown' : small.length ? 'watch' : 'fine',
    finding: !isJudged
      ? `Shown when you hold ${MANY} or more ${what}.`
      : small.length
        ? `${small.length} of ${held.length} ${what} ${small.length === 1 ? 'is' : 'are'} below ${SMALL_PERCENT}% each, ${formatShare(together)} together.`
        : `Each of your ${held.length} ${what} is at least ${SMALL_PERCENT}% of the money.`,
    rows: isJudged
      ? small.map(({ key, name, value, share }) => ({ key, name, detail: money(value), value: formatShare(share), sign: 0 }))
      : [],
    note: 'If one of these doubles, the whole hardly moves, but each still needs to be followed. A position you are still building up is fine.',
  };
}

/** The same day one year later. yyyy-MM-dd */
export function yearAfter(date: string): string {
  return `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;
}

export function signed(amount: number, money: (amount: number) => string): string {
  return `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${money(Math.abs(amount))}`;
}

export function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}

export function sum<T>(items: readonly T[], valueOf: (item: T) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
