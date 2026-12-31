/** Matches the person's sales to what they bought, oldest units first, as Indian tax rules do. */
import { MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { MfEntry, UnitLot, isRunningSip } from '../../mutual-funds/mf-entry';
import { datedAmounts, planKey, profitOf } from './fund-calculations';
import { monthsBetween, yearlyReturn } from './fund-yearly-return';

/** Units have 4 decimals and SIP units are an estimate, so less than this is nothing. */
export const NO_UNITS = 0.001;
export const NO_MONEY = 0.005;

export interface SoldFund {
  sale: MfSale;
  /** What the sold units had cost; null when some of them were never entered as bought. */
  cost: number | null;
  profit: number | null;
  profitPercent: number | null;
  /** Percent per year (XIRR); null when held for less than a year, or when a date is not known. */
  yearlyReturn: number | null;
  /** Whole months from the first purchase to the sale; null when a date is not known. */
  heldMonths: number | null;
  /** The first and last day the sold units were bought; null when a date is not known. */
  boughtFrom: string | null;
  boughtUntil: string | null;
  /** The sold units by the day they were bought, as far as known. */
  lots: readonly UnitLot[];
}

export interface SalesTotals {
  sales: number;
  /** Of the sales whose cost is known, like the profit. */
  cost: number | null;
  received: number | null;
  profit: number | null;
  profitPercent: number | null;
  /** Received for sales whose cost is not known. */
  withoutCost: number;
}

/** What is left of each entry, and what became of each sale (newest first). today: yyyy-MM-dd. */
export function applySales(entries: readonly MfEntry[], sales: readonly MfSale[], today: string): { held: MfEntry[]; sold: SoldFund[] } {
  const left = entries.flatMap((entry) => entry.lots.map((lot) => ({ ...lot, entry })));
  // A purchase without a date counts as the oldest.
  left.sort((first, second) => (first.date ?? '').localeCompare(second.date ?? ''));
  const sold = [...sales].sort(oldestSaleFirst).map((sale) => {
    const taken: UnitLot[] = [];
    let missing = sale.units;
    for (const lot of left) {
      if (missing < NO_UNITS) {
        break;
      }
      if (lot.units <= 0 || planKey(lot.entry.purchase) !== planKey(sale) || (lot.date ?? '') > sale.saleDate) {
        continue;
      }
      const units = Math.min(lot.units, missing);
      const amount = (lot.amount * units) / lot.units;
      taken.push({ date: lot.date, units, amount });
      lot.units -= units;
      lot.amount -= amount;
      missing -= units;
    }
    return toSold(sale, taken, missing < NO_UNITS);
  });
  const held = entries
    .map((entry) =>
      afterSale(
        entry,
        left.filter((lot) => lot.entry === entry),
      ),
    )
    .filter((entry) => !entry.soldUnits || !isGone(entry) || isRunningSip(entry.purchase, today));
  return { held, sold: sold.reverse() };
}

function toSold(sale: MfSale, taken: readonly UnitLot[], isComplete: boolean): SoldFund {
  const cost = isComplete ? sum(taken, ({ amount }) => amount) : null;
  const dated = isComplete ? datedAmounts(taken) : null;
  return {
    sale,
    cost,
    ...(cost === null ? { profit: null, profitPercent: null } : profitOf(sale.amount, cost)),
    yearlyReturn: dated && yearlyReturn(dated, sale.amount, sale.saleDate),
    heldMonths: dated?.[0] ? monthsBetween(dated[0].date, sale.saleDate) : null,
    boughtFrom: dated?.at(0)?.date ?? null,
    boughtUntil: dated?.at(-1)?.date ?? null,
    lots: taken,
  };
}

function afterSale(entry: MfEntry, lots: readonly UnitLot[]): MfEntry {
  const units = sum(lots, (lot) => lot.units);
  const soldUnits = (entry.units ?? 0) - units;
  if (soldUnits < NO_UNITS) {
    return entry;
  }
  const valuedInvested = sum(lots, (lot) => lot.amount);
  return {
    ...entry,
    invested: entry.invested - entry.valuedInvested + valuedInvested,
    units: units < NO_UNITS ? 0 : units,
    valuedInvested,
    lots: lots.filter((lot) => lot.units >= NO_UNITS).map(({ date, amount, units: rest }) => ({ date, amount, units: rest })),
    soldUnits,
  };
}

/** Nothing left, and no money whose units are not known. */
function isGone({ units, invested, valuedInvested }: MfEntry): boolean {
  return !units && invested - valuedInvested < NO_MONEY;
}

/**
 * How many units of one plan can be sold on a day. entries: as bought. otherSales: all but the one being changed; a later
 * sale must still find its units.
 */
export function availableUnits(entries: readonly MfEntry[], otherSales: readonly MfSale[], key: string, saleDate: string): number {
  const lots = entries.filter(({ purchase }) => planKey(purchase) === key).flatMap((entry) => entry.lots);
  const sales = otherSales.filter((sale) => planKey(sale) === key);
  const leftOn = (day: string): number =>
    sum(lots, (lot) => ((lot.date ?? '') <= day ? lot.units : 0)) - sum(sales, (sale) => (sale.saleDate <= day ? sale.units : 0));
  const days = [saleDate, ...sales.map((sale) => sale.saleDate).filter((day) => day > saleDate)];
  const units = Math.min(...days.map(leftOn));
  return units < NO_UNITS ? 0 : units;
}

export function totalSales(sold: readonly SoldFund[]): SalesTotals {
  const known = sold.filter(({ cost }) => cost !== null);
  const cost = known.length ? sum(known, (one) => one.cost ?? 0) : null;
  const received = known.length ? sum(known, ({ sale }) => sale.amount) : null;
  return {
    sales: sold.length,
    cost,
    received,
    ...profitOf(received, cost ?? 0),
    withoutCost: sum(sold, (one) => (one.cost === null ? one.sale.amount : 0)),
  };
}

function oldestSaleFirst(first: MfSale, second: MfSale): number {
  return first.saleDate.localeCompare(second.saleDate) || first.id - second.id;
}

function sum<T>(items: readonly T[], valueOf: (item: T) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
