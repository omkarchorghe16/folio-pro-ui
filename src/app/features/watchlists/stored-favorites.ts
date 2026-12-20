import { WatchlistMarket } from '../../core/portfolio/wealth.models';

/** Where favorite stocks were kept before they were saved in the database. */
export const FAVORITE_SYMBOLS_STORAGE_KEY = 'folio-pro.favorite-symbols';

type StoredFavorites = Partial<Record<WatchlistMarket, string[]>>;

/** The market's favorite stocks still only in this browser; empty when there are none or the value is unreadable. */
export function readStoredFavorites(market: WatchlistMarket, storage: Storage = localStorage): string[] {
  const symbols = readAll(storage)[market];
  return Array.isArray(symbols) ? symbols.filter((symbol) => typeof symbol === 'string') : [];
}

/** Forgets the market's browser-only favorites, once they are saved in the database. */
export function clearStoredFavorites(market: WatchlistMarket, storage: Storage = localStorage): void {
  const stored = readAll(storage);
  delete stored[market];
  if (Object.keys(stored).length) {
    storage.setItem(FAVORITE_SYMBOLS_STORAGE_KEY, JSON.stringify(stored));
  } else {
    storage.removeItem(FAVORITE_SYMBOLS_STORAGE_KEY);
  }
}

function readAll(storage: Storage): StoredFavorites {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(FAVORITE_SYMBOLS_STORAGE_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as StoredFavorites) : {};
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {};
    }
    throw error;
  }
}
