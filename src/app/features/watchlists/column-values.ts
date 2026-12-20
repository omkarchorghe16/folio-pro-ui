import { WatchlistItem } from '../../core/portfolio/wealth.models';
import { formatMoney } from './market-data/profile-values';
import { weekRange } from './market-data/week-range';
import { AMOUNT_COLUMNS, PERCENT_COLUMNS, WatchlistColumnKey } from './watchlist-columns';

/** The value of one cell, used for showing and sorting. Every column without its own case is a market metric. */
export function columnValue(item: WatchlistItem, key: WatchlistColumnKey): string | number {
  switch (key) {
    case 'symbol':
      return item.symbol;
    case 'name':
      return item.name;
    case 'assetType':
      return item.assetType ?? '—';
    case 'price':
      return item.price ?? '—';
    case 'change':
      return item.change ?? '—';
    case 'trend':
      return item.trend ?? '—';
    // Sorts by where the price sits between the low and the high.
    case 'week52Range':
      return weekRange(item)?.percent ?? '—';
    case 'sector':
      return item.sector ?? '—';
    case 'score':
      return item.score ?? '—';
    case 'volume':
      return item.volume ?? '—';
    default:
      return item.metrics?.[key] ?? '—';
  }
}

/** Table text for the generic columns: money as T/B/M (rupees in Cr), percentages with 2 decimals, other decimals rounded. */
export function formatCell(item: WatchlistItem, key: WatchlistColumnKey, currency: WatchlistCurrency): string | number {
  const value = columnValue(item, key);
  if (typeof value !== 'number') {
    return value;
  }
  if (AMOUNT_COLUMNS.has(key)) {
    return formatMoney(value, currency);
  }
  if (PERCENT_COLUMNS.has(key)) {
    return `${value.toFixed(2)}%`;
  }
  return Number.isInteger(value) ? value : Number(value.toFixed(2));
}

type WatchlistCurrency = Parameters<typeof formatMoney>[1];
