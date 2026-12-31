/** The yearly return of dated purchases (XIRR): the one yearly rate at which they would have grown to today's value. */
import { DatedAmount } from '../../mutual-funds/mf-entry';

const DAY = 86_400_000;
const DAYS_PER_YEAR = 365;
const HIGHEST_RATE = 1e6;
const STEPS = 100;

export function daysBetween(from: string, until: string): number {
  return (Date.parse(until) - Date.parse(from)) / DAY;
}

/** Whole months, so that 12 is the day a yearly return is first shown. */
export function monthsBetween(from: string, until: string): number {
  return Math.max(0, Math.floor((daysBetween(from, until) * 12) / DAYS_PER_YEAR));
}

/** The first purchase is less than a year old. */
export function isShort(purchases: readonly DatedAmount[], valueDate: string): boolean {
  return purchases.every(({ date }) => daysBetween(date, valueDate) < DAYS_PER_YEAR);
}

/**
 * Percent per year. Null when the first purchase is less than a year old (a few good weeks would turn into a huge yearly
 * figure), and when no rate fits.
 */
export function yearlyReturn(purchases: readonly DatedAmount[], value: number | null, valueDate: string | null): number | null {
  if (!value || !valueDate || !purchases.length || isShort(purchases, valueDate)) {
    return null;
  }
  // A purchase newer than the NAV counts as made on the day of the value.
  const flows = purchases.map(({ date, amount }) => ({
    amount,
    years: Math.max(0, daysBetween(date, valueDate) / DAYS_PER_YEAR),
  }));
  // What the purchases would be worth at a rate only rises with the rate, so halving the range always finds the answer.
  const worthAt = (rate: number): number => flows.reduce((sum, { amount, years }) => sum + amount * (1 + rate) ** years, 0);
  let low = -1;
  let high = 1;
  while (worthAt(high) < value && high < HIGHEST_RATE) {
    high *= 2;
  }
  if (worthAt(low) > value || worthAt(high) < value) {
    return null;
  }
  for (let step = 0; step < STEPS; step++) {
    const middle = (low + high) / 2;
    if (worthAt(middle) < value) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return ((low + high) / 2) * 100;
}
