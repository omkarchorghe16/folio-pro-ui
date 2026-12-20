import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistItem } from '../../../core/portfolio/wealth.models';
import { UsMarketRow } from '../../../core/market/us-market.service';
import { Metrics, addCompanyFacts, cellValue } from './market-row-cells';
import { timestamp } from './profile-values';

/** Row values shown in a column of the same name. */
const METRIC_FIELDS = [
  'open',
  'dayHigh',
  'dayLow',
  'previousClose',
  'marketCap',
  'peRatio',
  'eps',
  'beta',
  'week52High',
  'week52Low',
  'industry',
  'exchange',
  'country',
  'website',
  'description',
] as const;
/** Only the price's provider has these; when it changes, the previous provider's values must not stay. */
const DAY_FIELDS = ['open', 'dayHigh', 'dayLow', 'previousClose'] as const;

/** Puts one merged US market row on a watchlist row. The market feed service has already chosen each value. */
export function applyUsMarketRow(item: WatchlistItem, row: UsMarketRow): WatchlistItem {
  const metrics: Metrics = { ...item.metrics };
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
  if (row.etf) {
    metrics.etf = cellValue(row.etf.value);
  }
  if (row.price) {
    metrics.priceSource = row.price.source;
    const savedAt = timestamp(row.price.asOf);
    if (savedAt !== undefined) {
      metrics.priceAsOf = formatLocalTime(savedAt);
    }
  }
  const description = row.description?.value;
  return {
    ...item,
    name: row.companyName?.value ?? item.name,
    price: row.price?.value ?? item.price,
    change: row.changePercentage?.value ?? item.change,
    sector: row.sector?.value ?? item.sector,
    volume: row.volume ? String(row.volume.value) : item.volume,
    assetType: row.etf?.value ? 'ETF' : item.assetType,
    metrics,
    // Feeds the description dialog.
    profileData: description ? { description } : item.profileData,
  };
}

export function usSymbols(items: readonly WatchlistItem[]): string[] {
  return [...new Set(items.map((item) => item.symbol.trim().toUpperCase()).filter((symbol) => symbol && !/(\.NS|\.BO)$/i.test(symbol)))];
}

/** Explains why US data is missing, so a failure is visible on the page, not only in the console. */
export function usMarketErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'US market data could not be loaded.';
  }
  if (error.status === 0 || error.status === 504) {
    return 'US market data could not be loaded: folio-market-feed-svc (port 8082) is not reachable.';
  }
  return `US market data could not be loaded (HTTP ${error.status}).`;
}

/** e.g. "29 Nov, 08:15", in the browser's time zone. */
function formatLocalTime(time: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(time);
}
