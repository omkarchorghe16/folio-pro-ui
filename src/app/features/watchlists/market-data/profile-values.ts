/** Tapetide expects the bare NSE symbol, e.g. RELIANCE rather than RELIANCE.NS. */
export function indiaApiSymbol(symbol: string): string {
  return symbol.trim().toUpperCase().replace(/\.(NS|BO)$/, '');
}

/** Milliseconds since the epoch for an ISO date-time, or undefined when missing or unreadable. */
export function timestamp(value: unknown): number | undefined {
  if (typeof value !== 'string' || !value.trim()) {
    return undefined;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : undefined;
}

/** e.g. "20 Nov 2026". */
export function formatIndiaDate(time: number): string {
  return new Date(time).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

/** e.g. "7 December 2026". */
export function formatIndiaLongDate(time: number): string {
  return new Date(time).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

/** e.g. "20 Nov, 03:59 pm IST". */
export function formatIndiaTime(time: number): string {
  return `${new Date(time).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata',
  })} IST`;
}

export function profileNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function profileString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** Reads numbers, including strings such as "1,234.5", "$12", "3.4%". Returns null for anything else. */
export function toSortableNumber(value: string | number): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = value.trim().replace(/[,$₹%\s]/g, '');
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

const CRORE = 1e7;

/**
 * Formats a raw amount for a watchlist: US dollars as e.g. $3.25T, $812.40B, $45.10M; Indian rupees in crores with
 * Indian digit grouping, e.g. ₹8,12,400 Cr or ₹45.20 Cr, never in trillions. Non-numeric values are shown as-is.
 */
export function formatMoney(value: string | number, currency: string): string {
  const amount = toSortableNumber(value);
  if (amount === null) {
    return String(value);
  }
  const sign = amount < 0 ? '-' : '';
  const absolute = Math.abs(amount);
  if (currency === 'INR') {
    const crores = absolute / CRORE;
    const digits = crores >= 1000 ? 0 : 2;
    return `${sign}₹${crores.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })} Cr`;
  }
  const units: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const unit = units.find(([threshold]) => absolute >= threshold);
  return unit
    ? `${sign}$${(absolute / unit[0]).toFixed(2)}${unit[1]}`
    : `${sign}$${absolute.toFixed(2)}`;
}
