import { WatchlistColumnPreferencesResponse } from '../../core/watchlists/watchlist-column-preferences.service';
import { WATCHLIST_COLUMNS, WatchlistColumnKey } from './watchlist-columns';

/** The columns of a person who has not saved any. */
export const DEFAULT_COLUMN_KEYS: WatchlistColumnKey[] = ['symbol', 'name', 'assetType', 'price', 'change', 'trend'];

/** Sorts the saved columns by displayOrder and drops keys this UI no longer knows about. */
export function columnKeysFromResponse(response: WatchlistColumnPreferencesResponse | null): WatchlistColumnKey[] {
  const columns = Array.isArray(response?.columns) ? response.columns : [];
  return validColumnKeys([...columns]
    .sort((first, second) => first.displayOrder - second.displayOrder)
    .map((column) => column.columnKey));
}

/** Known keys only, each once, in the given order. */
export function validColumnKeys(keys: string[]): WatchlistColumnKey[] {
  const validKeys = new Set<string>(WATCHLIST_COLUMNS.map((column) => column.key));
  return [...new Set(keys)].filter((key): key is WatchlistColumnKey => validKeys.has(key));
}
