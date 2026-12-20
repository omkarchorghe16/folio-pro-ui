import { WatchlistGroup } from '../../core/portfolio/wealth.models';
import { ApiWatchlist } from '../../core/watchlists/watchlists.service';
import {
  FAVORITES_LIST_ID,
  emptyGroup,
  favoriteSymbolsOf,
  favoritesGroup,
  isSavedListId,
  sessionGroup,
  toWatchlistGroup,
  withFavorite,
  withItemsAdded,
  withMarketRows,
  withoutItem,
} from './watchlist-lists';

const api: ApiWatchlist = {
  id: 4,
  name: 'Ideas',
  market: 'US',
  currency: 'USD',
  userId: 1,
  isFavorite: true,
  items: [
    { id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: true },
    { id: 2, symbol: 'MSFT', name: 'Microsoft', isFavorite: false },
  ],
};
const lists: WatchlistGroup[] = [
  {
    id: '1',
    name: 'A',
    market: 'US',
    currency: 'USD',
    items: [
      { symbol: 'AAPL', name: 'Apple' },
      { symbol: 'MSFT', name: 'Microsoft' },
    ],
  },
  {
    id: '2',
    name: 'B',
    market: 'US',
    currency: 'USD',
    items: [
      { symbol: 'AAPL', name: 'Apple' },
      { symbol: 'NVDA', name: 'NVIDIA' },
    ],
  },
];

describe('watchlist lists', () => {
  it('tells saved ids from session ids', () => {
    expect(isSavedListId('12')).toBe(true);
    expect(isSavedListId('custom-1')).toBe(false);
    expect(isSavedListId('')).toBe(false);
    expect(isSavedListId(FAVORITES_LIST_ID)).toBe(false);
  });

  it('turns the service answer into a list and finds the favorite stocks', () => {
    expect(toWatchlistGroup(api)).toEqual({
      id: '4',
      name: 'Ideas',
      market: 'US',
      currency: 'USD',
      isFavorite: true,
      items: [
        { symbol: 'AAPL', name: 'Apple' },
        { symbol: 'MSFT', name: 'Microsoft' },
      ],
    });
    expect([...favoriteSymbolsOf([api])]).toEqual(['AAPL']);
  });

  it('gathers each favorite stock once for the Favorites entry', () => {
    const group = favoritesGroup('US', lists, new Set(['AAPL', 'NVDA']));
    expect(group.id).toBe(FAVORITES_LIST_ID);
    expect(group.items.map((item) => item.symbol)).toEqual(['AAPL', 'NVDA']);
    expect(favoritesGroup('India', [], new Set()).currency).toBe('INR');
  });

  it('names the empty entry by whether lists are loading, and makes session lists', () => {
    expect(emptyGroup('US', true).name).toBe('Loading watchlists…');
    expect(emptyGroup('India', false)).toMatchObject({ name: 'No watchlists', currency: 'INR', id: '' });
    expect(sessionGroup('Mine', 'US')).toMatchObject({ name: 'Mine', items: [], currency: 'USD' });
    expect(sessionGroup('Mine', 'US').id).toMatch(/^custom-/);
  });

  it('changes one list and leaves the others as they are', () => {
    expect(withFavorite(lists, '2', true).map((list) => list.isFavorite)).toEqual([undefined, true]);
    const added = withItemsAdded(lists, '1', [{ symbol: 'TSLA', name: 'Tesla' }]);
    expect(added[0].items.map((item) => item.symbol)).toEqual(['AAPL', 'MSFT', 'TSLA']);
    expect(added[1]).toBe(lists[1]);
    const removed = withoutItem(lists, '2', 'AAPL');
    expect(removed[1].items.map((item) => item.symbol)).toEqual(['NVDA']);
    expect(removed[0]).toBe(lists[0]);
  });

  it('applies market rows to the lists of that market only', () => {
    const rows = [{ symbol: 'AAPL', price: 190 }];
    const apply = (item: { symbol: string; name: string }, row: { price: number }) => ({ ...item, price: row.price });
    const other: WatchlistGroup = { ...lists[0], id: '9', market: 'India' };
    const result = withMarketRows([...lists, other], 'US', rows, (symbol) => symbol.toUpperCase(), apply);
    expect(result[0].items[0].price).toBe(190);
    expect(result[0].items[1].price).toBeUndefined();
    expect(result[1].items[0].price).toBe(190);
    expect(result[2]).toBe(other);
  });
});
