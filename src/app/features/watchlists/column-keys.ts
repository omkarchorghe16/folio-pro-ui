import { WatchlistColumnPreferencesResponse } from '../../core/watchlists/watchlist-column-preferences.service';
import { WATCHLIST_COLUMNS, WatchlistColumnKey } from './watchlist-columns';

/** The columns of a person who has not saved any. */
export const DEFAULT_COLUMN_KEYS: WatchlistColumnKey[] = ['symbol', 'name', 'assetType', 'price', 'change', 'trend'];

/** Columns this UI no longer offers, and the one that shows their values: the 52-week high and low are drawn as one range bar. */
const REPLACED_COLUMNS = new Map<string, WatchlistColumnKey>([
  ['week52High', 'week52Range'],
  ['week52Low', 'week52Range'],
]);

/** Sorts the saved columns by displayOrder, swaps replaced columns and drops keys this UI no longer knows about. */
export function columnKeysFromResponse(response: WatchlistColumnPreferencesResponse | null): WatchlistColumnKey[] {
  const columns = Array.isArray(response?.columns) ? response.columns : [];
  return validColumnKeys([...columns].sort((first, second) => first.displayOrder - second.displayOrder).map((column) => column.columnKey));
}

/** Known keys only, each once, in the given order; a replaced column gives its place to the one that took over. */
export function validColumnKeys(keys: string[]): WatchlistColumnKey[] {
  const validKeys = new Set<string>(WATCHLIST_COLUMNS.map((column) => column.key));
  const currentKeys = keys.map((key) => REPLACED_COLUMNS.get(key) ?? key);
  return [...new Set(currentKeys)].filter((key): key is WatchlistColumnKey => validKeys.has(key));
}
