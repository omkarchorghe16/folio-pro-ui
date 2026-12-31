/** Values the person's mutual fund purchases with the latest NAV, and splits them by category and sector. */
import { MfFundDetail, MfPlanType } from '../../../core/mutual-funds/mutual-fund.models';
import { DatedAmount, MfEntry, UnitLot, isRunningSip, monthlyUntil } from '../../mutual-funds/mf-entry';
import { planNav } from '../../mutual-funds/mf-view';
import { DAYS_PER_YEAR, daysBetween, isShort, yearlyReturn } from './fund-yearly-return';

/**
 * KNOWN; ESTIMATED: a SIP without a start date, whose months follow from its totals and monthly amount; SHORT: the first purchase
 * is less than a year old; NO_DATE: a purchase date is missing; WRONG_DATE: a date before the fund existed; NONE: no value.
 */
export type YearlyReturnState = 'KNOWN' | 'ESTIMATED' | 'SHORT' | 'NO_DATE' | 'WRONG_DATE' | 'NONE';

/** All entries of one plan of one fund, without what was sold. */
export interface FundPosition {
  /** Whole months since the first purchase of what is held; null when its date is not known. */
  heldMonths: number | null;
  /** The months follow from a SIP's totals and monthly amount. */
  isHeldEstimated: boolean;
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
  /** Percent per year (XIRR) of the same purchases; null when `yearlyReturnState` says why. */
  yearlyReturn: number | null;
  yearlyReturnState: YearlyReturnState;
}

export interface FundTotals {
  /** Funds that the yearly return leaves out, because a date is missing or cannot be right. */
  withoutYearlyReturn: string[];
  /** Funds that it leaves out because they are held for less than a year. */
  underOneYear: string[];
  invested: number;
  /** Null when no purchase can be valued. */
  currentValue: number | null;
  valuedInvested: number;
  profit: number | null;
  profitPercent: number | null;
  /** Percent per year (XIRR) of the same purchases; null when `yearlyReturnState` says why. */
  yearlyReturn: number | null;
  yearlyReturnState: YearlyReturnState;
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

/** The end of every name in the catalog ("Direct Growth"); it says nothing in a card. */
const PLAN_IN_NAME = /[\s-]+(direct|regular)?[\s-]*(plan)?[\s-]*growth$/i;

/** The fund's name without its plan, which only a Regular plan is marked with. */
export function displayName({ name, planType }: { name: string; planType?: MfPlanType }): string {
  return `${name.replace(PLAN_IN_NAME, '')}${planType === 'REGULAR' ? ' (Regular)' : ''}`;
}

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
  const dates = purchaseDates(withUnits, planType, fund);
  return {
    key,
    heldMonths: monthsHeld(dates.amounts, latest?.navDate ?? null),
    isHeldEstimated: dates.state === 'ESTIMATED',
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
    ...yearlyReturnOf(dates, currentValue, latest?.navDate ?? null),
  };
}

export function totalFunds(positions: readonly FundPosition[]): FundTotals {
  const valued = positions.filter((position) => position.currentValue !== null);
  const currentValue = valued.length ? sum(valued, (position) => position.currentValue ?? 0) : null;
  const valuedInvested = sum(valued, (position) => position.valuedInvested);
  const dated = valued.map(({ entries, planType, fund, name, currentValue: value, yearlyReturnState }) => ({
    name: displayName({ name, planType }),
    isShort: yearlyReturnState === 'SHORT',
    value: value ?? 0,
    dates: purchaseDates(
      entries.filter((entry) => entry.units !== null),
      planType,
      fund,
    ),
  }));
  const short = dated.filter((one) => one.isShort);
  // A fund held for less than a year has no yearly return of its own, so it does not colour the total either.
  const older = dated.filter((one) => one.dates.amounts && !one.isShort);
  const counted = older.length ? older : short;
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
    ...yearlyReturnOf(
      {
        amounts: counted.length ? counted.flatMap(({ dates }) => dates.amounts ?? []) : null,
        state: counted.some(({ dates }) => dates.state === 'ESTIMATED')
          ? 'ESTIMATED'
          : counted.length
            ? 'KNOWN'
            : (dated[0]?.dates.state ?? 'NONE'),
      },
      sum(counted, ({ value }) => value),
      valueDate,
    ),
    withoutYearlyReturn: dated.filter(({ dates }) => !dates.amounts).map(({ name }) => name),
    underOneYear: older.length ? short.map(({ name }) => name) : [],
  };
}

function monthsHeld(amounts: readonly DatedAmount[] | null, valueDate: string | null): number | null {
  if (!amounts?.length || !valueDate) {
    return null;
  }
  const first = amounts.map(({ date }) => date).sort()[0];
  return Math.max(0, Math.floor((daysBetween(first, valueDate) * 12) / DAYS_PER_YEAR));
}

interface PurchaseDates {
  /** Null when a date is missing or cannot be right. */
  amounts: DatedAmount[] | null;
  state: YearlyReturnState;
}

function yearlyReturnOf(
  { amounts, state }: PurchaseDates,
  value: number | null,
  valueDate: string | null,
): { yearlyReturn: number | null; yearlyReturnState: YearlyReturnState } {
  if (!amounts?.length || !value || !valueDate) {
    return { yearlyReturn: null, yearlyReturnState: amounts || !value ? 'NONE' : state };
  }
  if (isShort(amounts, valueDate)) {
    return { yearlyReturn: null, yearlyReturnState: 'SHORT' };
  }
  const rate = yearlyReturn(amounts, value, valueDate);
  return { yearlyReturn: rate, yearlyReturnState: rate === null ? 'NONE' : state };
}

/** Units can be bought some weeks before a fund's launch date, while it is first offered. */
const FIRST_OFFER_DAYS = 45;

/** What was paid on which day. A SIP without a start date gets one instalment a month back from the day of its totals. */
function purchaseDates(entries: readonly MfEntry[], planType: MfPlanType, fund: MfFundDetail | null): PurchaseDates {
  const lots = entries.flatMap(({ purchase, lots }) => lots.map((lot) => ({ ...lot, purchase })));
  // The catalog knows the launch of the Direct plan only; a Regular plan can be older.
  const launch = planType === 'DIRECT' ? fund?.launchDate : null;
  if (launch && lots.some(({ date }) => date && daysBetween(date, launch) > FIRST_OFFER_DAYS)) {
    return { amounts: null, state: 'WRONG_DATE' };
  }
  const amounts: DatedAmount[] = [];
  let state: YearlyReturnState = 'KNOWN';
  for (const { date, amount, purchase } of lots) {
    if (date) {
      amounts.push({ date, amount });
    } else if (purchase.investmentType === 'SIP' && purchase.sipAmount && purchase.totalsDate) {
      amounts.push(...monthlyUntil(purchase.totalsDate, amount, purchase.sipAmount));
      state = 'ESTIMATED';
    } else {
      return { amounts: null, state: 'NO_DATE' };
    }
  }
  return { amounts, state };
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
