import { WatchlistGroup, WatchlistMarket } from '../../core/portfolio/wealth.models';

/** What the parts of the Watchlists page (order, stars, stock changes) read from and write to the page. */
export interface WatchlistPage {
  market(): WatchlistMarket;
  lists(): WatchlistGroup[];
  setLists(lists: WatchlistGroup[]): void;
  setStatus(message: string): void;
}
