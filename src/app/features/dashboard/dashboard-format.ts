import { Currency } from '../../core/portfolio/portfolio-entries.models';
import { formatDate, numberLocale } from '../../core/preferences/display-format';

export const MISSING = '—';

type OptionalNumber = number | null | undefined;

/** Shown in front of amount fields. */
export function currencySymbol(currency: Currency): string {
  return currency === 'INR' ? '₹' : '$';
}

/** Money on the Dashboard is always whole rupees or dollars (no paise or cents); Indian digit grouping for INR. */
export function formatMoney(value: OptionalNumber, currency: Currency): string {
  if (value === null || value === undefined) {
    return MISSING;
  }
  const rounded = Math.round(value) || 0; // `|| 0` turns -0 (a loss under half a unit) into 0, so it never shows as "-$0"
  return new Intl.NumberFormat(numberLocale(currency === 'INR'), {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);
}

/** Adds + to gains; losses already carry a minus sign. A gain that rounds to zero shows as 0, without a sign. */
export function formatSignedMoney(value: OptionalNumber, currency: Currency): string {
  const text = formatMoney(value, currency);
  return value !== null && value !== undefined && Math.round(value) > 0 ? `+${text}` : text;
}

export function formatSignedPercent(value: OptionalNumber): string {
  if (value === null || value === undefined) {
    return MISSING;
  }
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

/** A part of the whole, 12.3 to "12.30%". */
export function formatShare(value: number): string {
  return `${value.toFixed(2)}%`;
}

/** Shares or units, with at most two decimals. A holding too small for that, such as a part of a coin, is "<0.01" and never 0. */
export function formatQuantity(value: OptionalNumber): string {
  return value && value > 0 && value < 0.01 ? '<0.01' : quantityText(value, 2);
}

/** Every decimal that is saved; only where the person types or checks a number of units, because a rounded one can be too many. */
export function formatExactQuantity(value: OptionalNumber): string {
  return quantityText(value, 8);
}

function quantityText(value: OptionalNumber, decimals: number): string {
  return value === null || value === undefined
    ? MISSING
    : new Intl.NumberFormat(numberLocale(false), { maximumFractionDigits: decimals }).format(value);
}

/** CSS class for a gain or loss; none for zero or missing. */
export function gainClass(value: OptionalNumber): string {
  return !value ? '' : value > 0 ? 'text-success' : 'text-danger';
}

/** The current calendar month as yyyy-MM, in local time. */
export function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

/** "2026-11" to "Nov 2026" (or 2026-11, by the date format chosen in Settings). */
export function formatMonth(month: string): string {
  return formatDate(month, 'monthYear');
}

/** The yyyy-MM month `offset` months after `month` (negative for earlier). */
export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1)).toISOString().slice(0, 7);
}

/**
 * Reads a typed non-negative decimal, ignoring $, ₹, thousands separators and spaces. Null when it is not a number or has
 * more digits than the backend stores.
 */
export function parseDecimal(text: string, maxIntegerDigits: number, maxFractionDigits: number): number | null {
  const cleaned = text.replace(/[$₹,\s]/g, '');
  const pattern = new RegExp(`^(\\d{1,${maxIntegerDigits}}(\\.\\d{0,${maxFractionDigits}})?|\\.\\d{1,${maxFractionDigits}})$`);
  return pattern.test(cleaned) ? Number(cleaned) : null;
}
