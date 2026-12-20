import { problemText } from '../../core/http/problem-text';
import { IndiaIpoDetail, IpoCurrency, IpoListing, IpoMarket } from '../../core/ipo/ipo.models';
import { formatDate, numberLocale } from '../../core/preferences/display-format';

export interface IpoStatusTab {
  status: string;
  label: string;
  /** One line under the tabs about what the status means. */
  hint: string;
}

/** The statuses of each market, in the order the tabs show them. */
export const IPO_STATUS_TABS: Readonly<Record<IpoMarket, readonly IpoStatusTab[]>> = {
  US: [
    { status: 'expected', label: 'Expected', hint: 'Not priced yet; the date is when pricing is expected.' },
    { status: 'priced', label: 'Priced', hint: 'Priced and starting to trade.' },
    { status: 'filed', label: 'Filed', hint: 'Filed with the SEC; no date or price yet.' },
    { status: 'withdrawn', label: 'Withdrawn', hint: 'The company pulled the offering.' },
  ],
  India: [
    { status: 'upcoming', label: 'Upcoming', hint: 'Bidding has not opened yet.' },
    { status: 'open', label: 'Open now', hint: 'Bidding is open.' },
    { status: 'closed', label: 'Closed', hint: 'Bidding is over; allotment and listing are pending.' },
    { status: 'listed', label: 'Listed', hint: 'Trading on the exchange.' },
  ],
};

const DAY_MILLISECONDS = 86_400_000;

/** A yyyy-mm-dd day as a local date (not shifted by the time zone); null for anything else. */
export function parseDay(value: string | undefined | null): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

/** A day in the person's date format, e.g. "08 Dec 2026"; — when there is no date. */
export function formatDay(value: string | undefined | null): string {
  const day = parseDay(value);
  return day ? formatDate(value, 'date') : '—';
}

/** Whole days from today to the day (negative when it is past). */
export function daysFromToday(value: string | undefined | null, today: Date): number | null {
  const day = parseDay(value);
  if (!day) {
    return null;
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((day.getTime() - start.getTime()) / DAY_MILLISECONDS);
}

function inDays(days: number): string {
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}

function daysAgo(days: number): string {
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** A plain sentence about where the IPO stands today, e.g. "Bidding opens in 2 days". */
export function describeTiming(ipo: IpoListing, today: Date): string {
  const start = daysFromToday(ipo.date, today);
  const end = daysFromToday(ipo.endDate, today);
  switch (ipo.status) {
    case 'expected':
      return start === null
        ? 'Date to be announced'
        : start > 0
          ? `Pricing expected ${inDays(start)}`
          : start === 0
            ? 'Pricing expected today'
            : `Pricing was expected ${daysAgo(-start)}; not priced yet`;
    case 'priced':
      return start === null ? 'Priced' : start > 0 ? `Prices ${inDays(start)}` : start === 0 ? 'Priced today' : `Priced ${daysAgo(-start)}`;
    case 'filed':
      return 'Filed with the SEC';
    case 'withdrawn':
      return 'Withdrawn';
    case 'upcoming':
      return start === null
        ? 'Dates to be announced'
        : start > 0
          ? `Bidding opens ${inDays(start)}`
          : start === 0
            ? 'Bidding opens today'
            : 'Bidding should have opened';
    case 'open':
      return end === null
        ? 'Bidding is open'
        : end > 0
          ? `Bidding closes ${inDays(end)}`
          : end === 0
            ? 'Bidding closes today'
            : 'Bidding is open';
    case 'closed':
      return end === null ? 'Bidding closed' : `Bidding closed ${daysAgo(-end)}`;
    case 'listed':
      return 'Listed';
    default:
      return ipo.status;
  }
}

/** Upcoming and open IPOs, soonest first; the others, newest first. Rows without a date go last. */
export function sortIpos(items: readonly IpoListing[], status: string): IpoListing[] {
  const soonestFirst = status === 'expected' || status === 'upcoming' || status === 'open';
  return [...items].sort((first, second) => {
    const a = parseDay(first.date)?.getTime();
    const b = parseDay(second.date)?.getTime();
    if (a === undefined || b === undefined) {
      return a === b ? 0 : a === undefined ? 1 : -1;
    }
    return soonestFirst ? a - b : b - a;
  });
}

/** In the saved order; IPOs it does not name, such as new ones, follow in the order given. */
export function orderIpos(items: readonly IpoListing[], order: readonly string[]): IpoListing[] {
  const place = new Map(order.map((id, index) => [id, index]));
  const placeOf = (ipo: IpoListing) => place.get(ipo.id) ?? order.length;
  return [...items].sort((first, second) => placeOf(first) - placeOf(second));
}

/** Rows whose name, symbol or industry contains the text (any case); all rows for an empty text. */
export function filterIpos(items: readonly IpoListing[], text: string): IpoListing[] {
  const needle = text.trim().toLowerCase();
  return needle
    ? items.filter((ipo) => [ipo.name, ipo.symbol, ipo.industry].some((part) => part?.toLowerCase().includes(needle)))
    : [...items];
}

export function formatPrice(value: number | undefined, currency: IpoCurrency): string {
  if (value === undefined || value === null) {
    return '—';
  }
  return new Intl.NumberFormat(numberLocale(currency === 'INR'), {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
}

/** "$14.00 – $16.00", one price when both ends match, — when none. */
export function formatPriceRange(ipo: IpoListing): string {
  const { priceLow: low, priceHigh: high, currency } = ipo;
  if (low === undefined && high === undefined) {
    return '—';
  }
  if (low === undefined || high === undefined || low === high) {
    return formatPrice(low ?? high, currency);
  }
  return `${formatPrice(low, currency)} – ${formatPrice(high, currency)}`;
}

/** USD as $115M; INR in crores (₹281 Cr). */
export function formatOfferSize(amount: number | undefined, currency: IpoCurrency): string {
  if (amount === undefined || amount === null) {
    return '—';
  }
  if (currency === 'INR') {
    const crore = amount / 10_000_000;
    return `₹${crore.toLocaleString(numberLocale(true), { maximumFractionDigits: crore < 100 ? 1 : 0 })} Cr`;
  }
  return new Intl.NumberFormat(numberLocale(false), {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Percent with a sign, e.g. +3.70%. */
export function formatPercent(value: number | undefined): string {
  return value === undefined || value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

/** How far a price is above or below the issue price, in percent; null when either is missing or the issue price is 0. */
export function changeFrom(issuePrice: number | undefined, price: number | undefined): number | null {
  return issuePrice && price !== undefined ? ((price - issuePrice) / issuePrice) * 100 : null;
}

/** The least a retail investor must put in: one lot at the top of the price band (India). */
export function minimumInvestment(detail: IndiaIpoDetail): number | null {
  const price = detail.cutOffPrice ?? detail.listing.priceHigh;
  const quantity = detail.minimumQuantity ?? detail.lotSize;
  return price !== undefined && quantity ? price * quantity : null;
}

/** The IPO's top price: the issue price listed IPOs are measured from. */
export function issuePrice(detail: IndiaIpoDetail): number | undefined {
  return detail.cutOffPrice ?? detail.listing.priceHigh;
}

/** A short, plain reason for a failed IPO request, by the kind of failure; the provider's own text is not shown. */
export function ipoErrorMessage(error: unknown, fallback: string): string {
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : NaN;
  if (status === 0 || status === 504) {
    return `${fallback} The market data service (port 8082) is not reachable.`;
  }
  if (status === 429) {
    return `${fallback} ${problemText(error) ?? 'The data provider is busy; try again in a few minutes.'}`;
  }
  if (status === 503) {
    return `${fallback} The data provider is not available right now.`;
  }
  return fallback;
}
