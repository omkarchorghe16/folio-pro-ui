import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistItem } from '../../../core/portfolio/wealth.models';
import { IndiaMarketRow } from '../../../core/market/india-market.service';
import { Metrics, addCompanyFacts } from './market-row-cells';
import { formatIndiaLongDate, formatIndiaTime, timestamp } from './profile-values';
import { indiaApiSymbol } from '../../../shared/utils/india-symbol';

/** Row values shown in a column of the same name. */
const METRIC_FIELDS = [
  'open',
  'dayHigh',
  'dayLow',
  'previousClose',
  'peRatio',
  'priceToBook',
  'roe',
  'roa',
  'roce',
  'industry',
  'description',
] as const;
/** Only the price's provider has these; when it changes, the previous provider's values must not stay. */
const DAY_FIELDS = ['open', 'dayHigh', 'dayLow', 'previousClose'] as const;
/** The ratios named in "Fundamentals as of". */
const RATIOS = [
  { field: 'peRatio', label: 'P/E' },
  { field: 'priceToBook', label: 'P/B' },
  { field: 'roe', label: 'ROE' },
  { field: 'roa', label: 'ROA' },
  { field: 'roce', label: 'ROCE' },
] as const;

/** Puts one merged India market row on a watchlist row. The market feed service has already chosen each value. */
export function applyIndiaMarketRow(item: WatchlistItem, row: IndiaMarketRow): WatchlistItem {
  const metrics: Metrics = { ...item.metrics, currency: 'INR', country: 'India' };
  for (const field of DAY_FIELDS) {
    delete metrics[field];
  }
  addCompanyFacts(metrics, row.company?.value);
  for (const field of METRIC_FIELDS) {
    const entry = row[field];
    if (entry) {
      metrics[field] = entry.value;
    }
  }
  if (row.change) {
    metrics.changeAmount = row.change.value;
  }
  if (row.price) {
    metrics.priceSource = row.price.source;
    const priceTime = timestamp(row.price.asOf);
    if (priceTime !== undefined) {
      metrics.priceAsOf = formatIndiaTime(priceTime);
    }
  }
  const fundamentalsAsOf = describeFundamentals(row);
  if (fundamentalsAsOf) {
    metrics.fundamentalsAsOf = fundamentalsAsOf;
  }
  // A Tapetide name replaces the saved one; an Upstox name only fills a row without one.
  const name = row.companyName;
  const useName = name && (name.source === 'Tapetide' || !item.name || indiaApiSymbol(item.name) === row.symbol);
  const description = row.description?.value;
  return {
    ...item,
    name: useName ? name.value : item.name,
    price: row.price?.value ?? item.price,
    change: row.changePercentage?.value ?? item.change,
    sector: row.sector?.value ?? item.sector,
    volume: row.volume ? String(row.volume.value) : item.volume,
    assetType: row.assetType?.value ?? item.assetType,
    metrics,
    // Feeds the description dialog.
    profileData: description ? { description } : item.profileData,
  };
}

/** e.g. "7 December 2026": the newest day any fundamentals figure of the row was saved; empty when none is known. */
function describeFundamentals(row: IndiaMarketRow): string {
  const upstox = RATIOS.filter(({ field }) => row[field]?.source === 'Upstox');
  const times = [timestamp(upstox.length ? row[upstox[0].field]?.asOf : undefined), timestamp(row.company?.asOf)].filter(
    (time): time is number => time !== undefined,
  );
  return times.length ? formatIndiaLongDate(Math.max(...times)) : '';
}

export function indiaSymbols(items: readonly WatchlistItem[]): string[] {
  return [...new Set(items.map((item) => indiaApiSymbol(item.symbol)).filter(Boolean))];
}

/** Explains why India data is missing, so a failure is visible on the page, not only in the console. */
export function indiaMarketErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'India market data could not be loaded.';
  }
  if (error.status === 0 || error.status === 504) {
    return 'India market data could not be loaded: folio-market-feed-svc (port 8082) is not reachable.';
  }
  return `India market data could not be loaded (HTTP ${error.status}).`;
}
