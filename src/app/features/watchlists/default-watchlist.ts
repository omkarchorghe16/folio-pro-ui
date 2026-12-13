import { WatchlistGroup } from '../../core/portfolio/wealth.models';

/** Name of the USA watchlist shown first in the dropdown and preselected on load (matched case-insensitively). */
const DEFAULT_US_WATCHLIST_NAME = 'TOP';

export function isDefaultWatchlist(watchlist: WatchlistGroup): boolean {
  return watchlist.market === 'US' && watchlist.name.trim().toUpperCase() === DEFAULT_US_WATCHLIST_NAME;
}
