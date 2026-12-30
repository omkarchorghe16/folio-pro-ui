/** Values the person's mutual fund purchases with the latest NAV, and splits them by category, company size and sector. */
import { MfFundDetail, MfPlanType } from '../../../core/mutual-funds/mutual-fund.models';
import { DatedAmount, MfEntry, UnitLot, isRunningSip } from '../../mutual-funds/mf-entry';
import { planNav } from '../../mutual-funds/mf-view';
import { yearlyReturn } from './fund-yearly-return';

/** All entries of one plan of one fund, without what was sold. */
export interface FundPosition {
  /** Scheme code and plan. */
  key: string;
  schemeCode: string;
  planType: MfPlanType;
  name: string;
  /** Null while its details are not loaded. */
  fund: MfFundDetail | null;
  /** Newest first. */
  entries: MfEntry[];
  invested: number;
  /** Of the entries with units; null when none has them. */
  units: number | null;
  nav: number | null;
  navDate: string | null;
  /** What those units cost; value and profit are about these only. */
  valuedInvested: number;
  currentValue: number | null;
  profit: number | null;
  profitPercent: number | null;
  /** Percent per year (XIRR) of the same purchases; null in the first year, or when a date is not known. */
  yearlyReturn: number | null;
}

export interface FundTotals {
  invested: number;
  /** Null when no purchase can be valued. */
  currentValue: number | null;
  valuedInvested: number;
  profit: number | null;
  profitPercent: number | null;
  /** Percent per year (XIRR) of the same purchases; null in the first year, or when a date is not known. */
  yearlyReturn: number | null;
}

export type FundBasis = 'invested' | 'currentValue';

export interface FundSlice {
  name: string;
  amount: number;
  /** Percent of the total. */
  share: number;
  /** Largest first. */
  funds: { key: string; name: string; amount: number | null; share: number | null }[];
}

export const NOT_BROKEN_DOWN = 'Cash and not broken down';
const NO_CATEGORY = 'Category not loaded';

const SIZE_BY_CATEGORY: Readonly<Record<string, string>> = {
  'equity-large-cap': 'Large cap',
  'equity-large-and-midcap': 'Large and mid cap',
  'equity-mid-cap': 'Mid cap',
  'equity-small-cap': 'Small cap',
};

/** The two plans of a fund have different NAVs, so they are held and sold apart. */
export function planKey({ schemeCode, planType }: { schemeCode: string; planType: MfPlanType }): string {
  return `${schemeCode}-${planType}`;
}

/** Largest invested first. */
export function toPositions(entries: readonly MfEntry[], funds: ReadonlyMap<string, MfFundDetail>): FundPosition[] {
  const byKey = new Map<string, MfEntry[]>();
  for (const entry of entries) {
    const key = planKey(entry.purchase);
    byKey.set(key, [...(byKey.get(key) ?? []), entry]);
  }
  return [...byKey]
    .map(([key, own]) => toPosition(key, own, funds.get(own[0].purchase.schemeCode) ?? null))
    .sort((first, second) => second.invested - first.invested);
}

function toPosition(key: string, entries: MfEntry[], fund: MfFundDetail | null): FundPosition {
  const { schemeCode, planType, fundName } = entries[0].purchase;
  const withUnits = entries.filter((entry) => entry.units !== null);
  const units = withUnits.length ? sum(withUnits, (entry) => entry.units ?? 0) : null;
  const latest = planNav(fund, planType);
  const currentValue = units !== null && latest ? units * latest.nav : null;
  const valuedInvested = currentValue === null ? 0 : sum(withUnits, (entry) => entry.valuedInvested);
  return {
    key,
    schemeCode,
    planType,
    name: fund?.name ?? fundName,
    fund,
    entries,
    invested: sum(entries, (entry) => entry.invested),
    units,
    nav: latest?.nav ?? null,
    navDate: latest?.navDate ?? null,
    valuedInvested,
    currentValue,
    ...profitOf(currentValue, valuedInvested),
    yearlyReturn: yearlyReturnOf(withUnits, currentValue, latest?.navDate ?? null),
  };
}

export function totalFunds(positions: readonly FundPosition[]): FundTotals {
  const valued = positions.filter((position) => position.currentValue !== null);
  const currentValue = valued.length ? sum(valued, (position) => position.currentValue ?? 0) : null;
  const valuedInvested = sum(valued, (position) => position.valuedInvested);
  const bought = valued.flatMap(({ entries }) => entries.filter((entry) => entry.units !== null));
  // NAVs of different funds can be a day or so apart; the newest date stands for all.
  const valueDate =
    valued
      .map(({ navDate }) => navDate ?? '')
      .sort()
      .at(-1) || null;
  return {
    invested: sum(positions, (position) => position.invested),
    currentValue,
    valuedInvested,
    ...profitOf(currentValue, valuedInvested),
    yearlyReturn: yearlyReturnOf(bought, currentValue, valueDate),
  };
}

/** One unknown date makes the whole rate unknown. */
function yearlyReturnOf(entries: readonly MfEntry[], value: number | null, valueDate: string | null): number | null {
  const dated = datedAmounts(entries.flatMap(({ lots }) => lots));
  return dated && yearlyReturn(dated, value, valueDate);
}

/** Null when a date is not known. */
export function datedAmounts(lots: readonly UnitLot[]): DatedAmount[] | null {
  const dated = lots.flatMap(({ date, amount }) => (date ? [{ date, amount }] : []));
  return dated.length === lots.length ? dated : null;
}

/** What the running SIPs invest each month. */
export function monthlySips(entries: readonly MfEntry[], today: string): number {
  return sum(entries, ({ purchase }) => (isRunningSip(purchase, today) ? (purchase.sipAmount ?? 0) : 0));
}

export function sliceByCategory(positions: readonly FundPosition[], basis: FundBasis): FundSlice[] {
  return slice(positions, basis, ({ fund }) => [
    { name: fund ? `${fund.category.group}: ${fund.category.name}` : NO_CATEGORY, percent: 100 },
  ]);
}

/** By the category's rule about company size, not by the companies a fund holds today. */
export function sliceBySize(positions: readonly FundPosition[], basis: FundBasis): FundSlice[] {
  return slice(positions, basis, ({ fund }) => [{ name: sizeOf(fund), percent: 100 }]);
}

function sizeOf(fund: MfFundDetail | null): string {
  if (!fund) {
    return NO_CATEGORY;
  }
  return fund.category.group === 'Equity' ? (SIZE_BY_CATEGORY[fund.category.key] ?? 'Any company size') : 'Not equity funds';
}

/** Looks through each fund to the sectors it holds. What a fund does not explain is a slice of its own. */
export function sliceBySector(positions: readonly FundPosition[], basis: FundBasis): FundSlice[] {
  return slice(positions, basis, ({ fund }) => {
    // Short positions have a negative weight and are left out; more than 100% (borrowed money) is scaled back.
    const sectors = (fund?.sectorAllocation ?? []).filter((sector) => sector.percent > 0);
    const known = sum(sectors, (sector) => sector.percent);
    const scale = known > 100 ? 100 / known : 1;
    const parts = sectors.map((sector) => ({ name: sector.name, percent: sector.percent * scale }));
    const rest = 100 - known;
    return rest > 0.05 ? [...parts, { name: NOT_BROKEN_DOWN, percent: rest }] : parts;
  });
}

function slice(
  positions: readonly FundPosition[],
  basis: FundBasis,
  partsOf: (position: FundPosition) => { name: string; percent: number }[],
): FundSlice[] {
  const total = sum(positions, (position) => position[basis] ?? 0);
  const shareOf = (amount: number): number => (total === 0 ? 0 : (amount / total) * 100);
  const byName = new Map<string, FundSlice['funds']>();
  for (const position of positions) {
    const whole = position[basis];
    if (whole === null) {
      continue;
    }
    for (const { name, percent } of partsOf(position)) {
      const amount = (whole * percent) / 100;
      byName.set(name, [...(byName.get(name) ?? []), { key: position.key, name: position.name, amount, share: shareOf(amount) }]);
    }
  }
  return [...byName]
    .map(([name, funds]) => {
      const amount = sum(funds, (fund) => fund.amount ?? 0);
      return { name, amount, share: shareOf(amount), funds: funds.sort(byAmount) };
    })
    .sort(byAmount);
}

export function profitOf(currentValue: number | null, invested: number): { profit: number | null; profitPercent: number | null } {
  const profit = currentValue === null ? null : currentValue - invested;
  return { profit, profitPercent: profit === null || invested === 0 ? null : (profit / invested) * 100 };
}

function sum<T>(items: readonly T[], valueOf: (item: T) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}

function byAmount(first: { amount: number | null }, second: { amount: number | null }): number {
  return (second.amount ?? 0) - (first.amount ?? 0);
}
