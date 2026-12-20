import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { ApiWatchlist } from '../../core/watchlists/watchlists.service';

/** The id of the "Favorites" entry of the dropdown, which gathers the favorite stocks of every list. */
export const FAVORITES_LIST_ID = '__favorites__';

const currencyOf = (market: WatchlistMarket): 'USD' | 'INR' => (market === 'US' ? 'USD' : 'INR');

/** True for a list saved in the database (a list made only in this session has a made-up id). */
export function isSavedListId(id: string): boolean {
  return /^\d+$/.test(id);
}

/** What the service answers, as the page's list. */
export function toWatchlistGroup(watchlist: ApiWatchlist): WatchlistGroup {
  return {
    id: String(watchlist.id),
    name: watchlist.name,
    market: watchlist.market,
    currency: watchlist.currency,
    isFavorite: watchlist.isFavorite === true,
    items: watchlist.items.map((item) => ({ symbol: item.symbol, name: item.name })),
  };
}

/** The favorite stocks of all the lists. */
export function favoriteSymbolsOf(watchlists: ApiWatchlist[]): Set<string> {
  return new Set(watchlists.flatMap((watchlist) => watchlist.items.filter((item) => item.isFavorite).map((item) => item.symbol)));
}

/** The "Favorites" entry: each favorite stock once, from whichever list holds it first. */
export function favoritesGroup(
  market: WatchlistMarket,
  watchlists: WatchlistGroup[],
  favoriteSymbols: ReadonlySet<string>,
): WatchlistGroup {
  return {
    id: FAVORITES_LIST_ID,
    name: 'Favorites',
    market,
    currency: currencyOf(market),
    items: watchlists
      .flatMap((watchlist) => watchlist.items)
      .filter(
        (item, index, items) =>
          favoriteSymbols.has(item.symbol) && items.findIndex((candidate) => candidate.symbol === item.symbol) === index,
      ),
  };
}

/** What stands in for the selected list when there is none. */
export function emptyGroup(market: WatchlistMarket, isLoading: boolean): WatchlistGroup {
  return {
    id: '',
    name: isLoading ? 'Loading watchlists…' : 'No watchlists',
    market,
    currency: currencyOf(market),
    items: [],
  };
}

/** A list made only in this session. */
export function sessionGroup(name: string, market: WatchlistMarket): WatchlistGroup {
  return { id: `custom-${Date.now()}`, name, market, currency: currencyOf(market), items: [] };
}

export function withFavorite(lists: WatchlistGroup[], id: string, isFavorite: boolean): WatchlistGroup[] {
  return lists.map((list) => (list.id === id ? { ...list, isFavorite } : list));
}

export function withItemsAdded(lists: WatchlistGroup[], id: string, items: WatchlistItem[]): WatchlistGroup[] {
  return lists.map((list) => (list.id !== id ? list : { ...list, items: [...list.items, ...items] }));
}

export function withoutItem(lists: WatchlistGroup[], id: string, symbol: string): WatchlistGroup[] {
  return lists.map((list) => (list.id !== id ? list : { ...list, items: list.items.filter((current) => current.symbol !== symbol) }));
}

/** Fills every list of the market that holds a returned symbol; `key` turns a list symbol into the service's spelling. */
export function withMarketRows<Row extends { symbol: string }>(
  lists: WatchlistGroup[],
  market: WatchlistMarket,
  rows: readonly Row[],
  key: (symbol: string) => string,
  apply: (item: WatchlistItem, row: Row) => WatchlistItem,
): WatchlistGroup[] {
  const bySymbol = new Map(rows.map((row) => [row.symbol, row]));
  return lists.map((list) =>
    list.market !== market
      ? list
      : {
          ...list,
          items: list.items.map((item) => {
            const row = bySymbol.get(key(item.symbol));
            return row ? apply(item, row) : item;
          }),
        },
  );
}
