import { WatchlistItem } from '../../core/portfolio/wealth.models';
import { toSortableNumber } from './market-data/profile-values';

export type SortDirection = 'asc' | 'desc';
type SortValue = number | string | null;

/** The value a cell sorts by: a number where it reads as one, otherwise lower-case text; null for an empty cell. */
export function sortValue(raw: string | number | null | undefined): SortValue {
  if (raw === '—' || raw === '' || raw === null || raw === undefined) {
    return null;
  }
  return toSortableNumber(raw) ?? String(raw).trim().toLowerCase();
}

/** Rows ordered by one column; rows keep their order when equal. */
export function sortRows(items: readonly WatchlistItem[], cell: (item: WatchlistItem) => string | number,
                         sortDirection: SortDirection): WatchlistItem[] {
  const direction = sortDirection === 'asc' ? 1 : -1;
  return items
    .map((item, index) => ({ item, index, value: sortValue(cell(item)) }))
    .sort((first, second) => {
      // Empty values always go last, whichever direction is chosen.
      if (first.value === null || second.value === null) {
        return first.value === second.value ? first.index - second.index : first.value === null ? 1 : -1;
      }
      const result = typeof first.value === 'number' && typeof second.value === 'number'
        ? first.value - second.value
        : String(first.value).localeCompare(String(second.value), undefined, { numeric: true, sensitivity: 'base' });
      return result * direction || first.index - second.index;
    })
    .map(({ item }) => item);
}
