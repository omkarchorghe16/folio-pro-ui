/** Works out what one saved entry (a lump sum or a SIP) comes to, from what the person typed and past NAVs. */
import { MfInstalment, MfInstalmentQuery, MfPurchase } from '../../core/mutual-funds/mutual-fund.models';
import { formatDate } from '../../core/preferences/display-format';

export interface DatedAmount {
  /** yyyy-MM-dd */
  date: string;
  amount: number;
}

/** Units bought on one day and what they cost. */
export interface UnitLot {
  /** yyyy-MM-dd; null when not known. */
  date: string | null;
  amount: number;
  units: number;
}

export type EntryValues = Omit<MfPurchase, 'id' | 'userId' | 'fundName'>;

export interface MfEntry {
  purchase: MfPurchase;
  invested: number;
  /** Null when not known. */
  units: number | null;
  /** What those units cost. */
  valuedInvested: number;
  /** The units by the day they were bought; they add up to units and valuedInvested. */
  lots: UnitLot[];
  /** Taken off the figures above, because they were sold. */
  soldUnits: number;
  /** Some units come from past NAVs and not from the person. */
  isEstimated: boolean;
  /** The last SIP instalment counted. */
  countedUntil: string | null;
}

/** A SIP instalment; units are null when past NAVs cannot be read. */
interface Due {
  date: string;
  amount: number;
  units: number | null;
}

/** What to ask the server for this entry; null when it needs no past NAV or lacks a date or amount for it. */
export function instalmentQuery(entry: EntryValues): MfInstalmentQuery | null {
  const { schemeCode, planType } = entry;
  const startDate = entry.investmentType === 'SIP' ? firstDue(entry) : entry.purchaseDate;
  if (!startDate) {
    return null;
  }
  if (entry.investmentType === 'SIP') {
    return entry.sipAmount ? { schemeCode, planType, amount: entry.sipAmount, startDate, endDate: entry.sipEndDate ?? null } : null;
  }
  return entry.units || !entry.amount ? null : { schemeCode, planType, amount: entry.amount, startDate, endDate: startDate };
}

/** Without a start date the months are counted from the day of the totals, whose own instalment is part of them. */
function firstDue({ purchaseDate, totalsDate }: EntryValues): string | null {
  return purchaseDate ?? totalsDate ?? null;
}

/** instalments: the answer to instalmentQuery; null when there is none. today: yyyy-MM-dd. */
export function toEntry(purchase: MfPurchase, instalments: readonly MfInstalment[] | null, today: string): MfEntry {
  return purchase.investmentType === 'SIP' ? sipEntry(purchase, instalments, today) : lumpSumEntry(purchase, instalments);
}

function lumpSumEntry(purchase: MfPurchase, instalments: readonly MfInstalment[] | null): MfEntry {
  const invested = purchase.amount ?? 0;
  const units = purchase.units ?? instalments?.[0]?.units ?? null;
  return {
    purchase,
    invested,
    units,
    valuedInvested: units === null ? 0 : invested,
    lots: units === null ? [] : [{ date: purchase.purchaseDate ?? null, amount: invested, units }],
    soldUnits: 0,
    isEstimated: units !== null && !purchase.units,
    countedUntil: null,
  };
}

function sipEntry(purchase: MfPurchase, instalments: readonly MfInstalment[] | null, today: string): MfEntry {
  const { totalsDate } = purchase;
  const dues = instalments ?? duesWithoutNav(purchase, today);
  const before = totalsDate && purchase.purchaseDate ? dues.filter(({ date }) => date <= totalsDate) : [];
  const later = totalsDate ? dues.filter(({ date }) => date > totalsDate) : dues;
  const totals = statedTotals(purchase, before);
  const laterWithUnits = later.filter(({ units }) => units !== null);
  const hasUnits = totals.units !== null || laterWithUnits.length > 0;
  const statedAndValued = totals.units === null ? 0 : totals.amount;
  return {
    purchase,
    invested: totals.amount + sumOf(later, ({ amount }) => amount),
    units: hasUnits ? (totals.units ?? 0) + sumOf(laterWithUnits, ({ units }) => units ?? 0) : null,
    valuedInvested: statedAndValued + sumOf(laterWithUnits, ({ amount }) => amount),
    lots: [
      ...(totals.units === null ? [] : spread(totals.amount, totals.units, before)),
      ...laterWithUnits.map(({ date, amount, units }) => ({ date, amount, units: units ?? 0 })),
    ],
    soldUnits: 0,
    isEstimated: laterWithUnits.length > 0 || (totals.units !== null && !purchase.units),
    countedUntil: dues.at(-1)?.date ?? totalsDate ?? null,
  };
}

/** The totals up to totalsDate. When only one of the two is given, the other follows from the average price of those months. */
function statedTotals({ amount, units }: MfPurchase, before: readonly Due[]): { amount: number; units: number | null } {
  const paid = sumOf(before, (due) => due.amount);
  const bought = before.every((due) => due.units !== null) ? sumOf(before, (due) => due.units ?? 0) : 0;
  if (amount) {
    return { amount, units: units ?? (bought ? (bought * amount) / paid : null) };
  }
  return { amount: units && bought ? (paid * units) / bought : paid, units: units ?? null };
}

/** The person's own totals, over the months in which they were paid; one lot without a date when those are not known. */
function spread(amount: number, units: number, before: readonly Due[]): UnitLot[] {
  const paid = sumOf(before, (due) => due.amount);
  if (!paid) {
    return [{ date: null, amount, units }];
  }
  const bought = before.every((due) => due.units !== null) ? sumOf(before, (due) => due.units ?? 0) : 0;
  return before.map((due) => ({
    date: due.date,
    amount: (amount * due.amount) / paid,
    units: units * (bought ? (due.units ?? 0) / bought : due.amount / paid),
  }));
}

/** The months that have passed, so that the amount invested is right also while past NAVs cannot be read. */
function duesWithoutNav(purchase: MfPurchase, today: string): Due[] {
  const { sipAmount, sipEndDate } = purchase;
  const start = firstDue(purchase);
  if (!start || !sipAmount) {
    return [];
  }
  const until = sipEndDate && sipEndDate < today ? sipEndDate : today;
  const [year, month, day] = start.split('-').map(Number);
  const dues: Due[] = [];
  for (let passed = 0; ; passed++) {
    const date = sameDay(year, month + passed, day);
    if (date > until) {
      return dues;
    }
    dues.push({ date, amount: sipAmount, units: null });
  }
}

/** The day of a month counted from January of the year (13 is the next January, 0 the last December), or the month's last day. */
function sameDay(year: number, month: number, day: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** A century; a mistyped monthly amount must not fill the memory. */
const MOST_MONTHS = 1200;

/** An amount paid in monthly instalments of about `instalment`, the last one on `until`. */
export function monthlyUntil(until: string, amount: number, instalment: number): DatedAmount[] {
  const [year, month, day] = until.split('-').map(Number);
  const months = Math.min(MOST_MONTHS, Math.max(1, Math.round(amount / instalment)));
  return Array.from({ length: months }, (_, back) => ({ date: sameDay(year, month - back, day), amount: amount / months }));
}

export function isRunningSip({ investmentType, sipAmount, sipEndDate }: MfPurchase, today: string): boolean {
  return investmentType === 'SIP' && !!sipAmount && (!sipEndDate || sipEndDate >= today);
}

/** "SIP of ₹5,000 a month since 05 Jan 2026" and the like. money: how to write an amount. */
export function entryLabel(purchase: MfPurchase, today: string, money: (amount: number) => string): string {
  const { purchaseDate, sipAmount, sipEndDate, amount } = purchase;
  if (purchase.investmentType === 'SIP') {
    const parts = [
      sipAmount ? `SIP of ${money(sipAmount)} a month` : 'SIP',
      purchaseDate ? `since ${formatDate(purchaseDate)}` : '',
      isRunningSip(purchase, today) || !sipEndDate ? '' : `until ${formatDate(sipEndDate)}`,
    ];
    return parts.filter(Boolean).join(' ');
  }
  const kind = purchase.investmentType === 'LUMP_SUM' ? 'Lump sum' : 'Purchase';
  return `${kind} of ${money(amount ?? 0)}${purchaseDate ? ` on ${formatDate(purchaseDate)}` : ''}`;
}

/** yyyy-MM-dd in the browser's time zone. */
export function localDay(moment = new Date()): string {
  const pad = (part: number): string => String(part).padStart(2, '0');
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

function sumOf<T>(items: readonly T[], valueOf: (item: T) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
