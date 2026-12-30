/** The texts of the purchase popup, and how they become an entry. */
import { MfInvestmentType, MfPlanType, MfPurchase, MfPurchaseChangeRequest } from '../../core/mutual-funds/mutual-fund.models';
import { formatMoney, parseDecimal } from '../dashboard/dashboard-format';
import { MfEntry } from './mf-entry';

const MAX_INTEGER_DIGITS = 12;
const MAX_AMOUNT_DECIMALS = 2;
const MAX_UNIT_DECIMALS = 4;
/** Amount, units and average price are rounded on statements, and stamp duty is taken off. */
const MAX_DIFFERENCE = 0.01;

export interface PurchaseForm {
  planType: MfPlanType;
  /** Empty when the person does not say. */
  investmentType: MfInvestmentType | '';
  purchaseDate: string;
  sipAmount: string;
  isRunning: boolean;
  sipEndDate: string;
  amount: string;
  units: string;
  /** Average NAV paid. */
  price: string;
  /** Up to when a SIP's amount and units count. */
  totalsDate: string;
}

export type FormResult = { request: MfPurchaseChangeRequest; problem: '' } | { request: null; problem: string };

export function toForm(purchase: MfPurchase | null, planType: MfPlanType, today: string): PurchaseForm {
  const amount = purchase?.amount;
  const units = purchase?.units;
  return {
    planType: purchase?.planType ?? planType,
    investmentType: purchase?.investmentType ?? '',
    purchaseDate: purchase?.purchaseDate ?? '',
    sipAmount: toText(purchase?.sipAmount),
    isRunning: !purchase?.sipEndDate,
    sipEndDate: purchase?.sipEndDate ?? '',
    amount: toText(amount),
    units: toText(units),
    price: amount && units ? toText(amount / units) : '',
    totalsDate: purchase?.totalsDate ?? today,
  };
}

/** typedPrice: the average price when the person typed it, not when it only shows amount / units. nav: of the lump sum's day. */
export function readForm(form: PurchaseForm, typedPrice: string, today: string, nav: number | null): FormResult {
  const isSip = form.investmentType === 'SIP';
  const totals = readTotals(form, typedPrice, isSip ? null : nav);
  if ('problem' in totals) {
    return { request: null, problem: totals.problem };
  }
  const { amount, units } = totals;
  const purchaseDate = form.purchaseDate || null;
  const sipAmount = isSip ? positive(form.sipAmount, MAX_AMOUNT_DECIMALS) : null;
  const sipEndDate = isSip && !form.isRunning ? form.sipEndDate || null : null;
  const totalsDate = isSip && (amount !== null || units !== null) ? form.totalsDate || null : null;
  const problem = firstProblem([
    [purchaseDate !== null && purchaseDate > today, 'The date must be today or earlier.'],
    [isSip && !!form.sipAmount.trim() && sipAmount === null, 'The SIP amount must be a number above 0 with at most 2 decimals.'],
    [isSip && !form.isRunning && (!sipEndDate || sipEndDate > today), 'Enter the date of the last instalment, today or earlier.'],
    [!!sipEndDate && !!purchaseDate && sipEndDate < purchaseDate, 'The last instalment is before the SIP start date.'],
    [
      isSip && amount === null && (!purchaseDate || sipAmount === null),
      'Enter the SIP start date and monthly amount, or the amount invested.',
    ],
    [!isSip && amount === null, 'Enter the amount invested, or the units with their average price.'],
    [isSip && (amount !== null || units !== null) && (!totalsDate || totalsDate > today), 'Enter up to which date your totals count.'],
    [!!totalsDate && !!purchaseDate && totalsDate < purchaseDate, 'The date of your totals is before the SIP start date.'],
  ]);
  return problem
    ? { request: null, problem }
    : {
        request: {
          planType: form.planType,
          investmentType: form.investmentType || null,
          purchaseDate,
          amount,
          units,
          sipAmount,
          sipEndDate,
          totalsDate,
        },
        problem: '',
      };
}

/** Any two of amount, units and average price give the third. */
function readTotals(
  form: PurchaseForm,
  typedPrice: string,
  nav: number | null,
): { amount: number | null; units: number | null } | { problem: string } {
  const amount = positive(form.amount, MAX_AMOUNT_DECIMALS);
  const units = positive(form.units, MAX_UNIT_DECIMALS);
  const price = positive(typedPrice, MAX_UNIT_DECIMALS);
  if (form.amount.trim() && amount === null) {
    return { problem: 'The amount must be a number above 0 with at most 2 decimals.' };
  }
  if (form.units.trim() && units === null) {
    return { problem: 'Units must be a number above 0 with at most 4 decimals.' };
  }
  if (typedPrice.trim() && price === null) {
    return { problem: 'The average price must be a number above 0 with at most 4 decimals.' };
  }
  if (price !== null && amount === null && units === null) {
    return { problem: 'With an average price, enter the units or the amount too.' };
  }
  if (price !== null && amount !== null && units !== null && Math.abs(units * price - amount) > amount * MAX_DIFFERENCE) {
    return {
      problem: `Units × average price is ${formatMoney(units * price, 'INR')}, but the amount is ${formatMoney(amount, 'INR')}. Clear one of the three and it is worked out.`,
    };
  }
  const paidPrice = price ?? nav;
  return {
    amount: amount ?? (units !== null && paidPrice !== null ? round(units * paidPrice, MAX_AMOUNT_DECIMALS) : null),
    units: units ?? (amount !== null && price !== null ? round(amount / price, MAX_UNIT_DECIMALS) : null),
  };
}

/**
 * A new monthly amount from the next instalment on: what the SIP came to so far is kept as its totals, so that the past is
 * not worked out again with the new amount.
 */
export function keepPast(request: MfPurchaseChangeRequest, past: MfEntry): MfPurchaseChangeRequest {
  return past.countedUntil && past.units !== null
    ? {
        ...request,
        amount: round(past.invested, MAX_AMOUNT_DECIMALS),
        units: round(past.units, MAX_UNIT_DECIMALS),
        totalsDate: past.countedUntil,
      }
    : request;
}

/** Without grouping or exponent, so that it can be read again. Empty when missing. */
export function toText(value: number | null | undefined): string {
  return value ? value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: MAX_UNIT_DECIMALS }) : '';
}

export function positiveAmount(text: string): number | null {
  return positive(text, MAX_AMOUNT_DECIMALS);
}

export function positiveUnits(text: string): number | null {
  return positive(text, MAX_UNIT_DECIMALS);
}

function positive(text: string, decimals: number): number | null {
  const value = parseDecimal(text, MAX_INTEGER_DIGITS, decimals);
  return value !== null && value > 0 ? value : null;
}

function round(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}

function firstProblem(checks: readonly [boolean, string][]): string {
  return checks.find(([isWrong]) => isWrong)?.[1] ?? '';
}
