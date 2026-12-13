import { WatchlistItem } from '../../core/portfolio/wealth.models';
import { sortRows } from './table-sorting';

const row = (symbol: string, price: number): WatchlistItem => ({ symbol, name: symbol, price });
const cell = (item: WatchlistItem): string | number => item.price || '—';
const symbols = (items: WatchlistItem[]): string[] => items.map((item) => item.symbol);

describe('sortRows', () => {
  const rows = [row('B', 20), row('EMPTY', 0), row('A', 5), row('C', 100)];

  it('sorts numbers by value with empty cells last', () => {
    expect(symbols(sortRows(rows, cell, 'asc'))).toEqual(['A', 'B', 'C', 'EMPTY']);
  });

  it('keeps empty cells last when sorting downwards', () => {
    expect(symbols(sortRows(rows, cell, 'desc'))).toEqual(['C', 'B', 'A', 'EMPTY']);
  });

  it('does not change the list it was given', () => {
    sortRows(rows, cell, 'asc');
    expect(symbols(rows)).toEqual(['B', 'EMPTY', 'A', 'C']);
  });
});
