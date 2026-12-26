import { signal } from '@angular/core';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistGroup } from '../../core/portfolio/wealth.models';
import { WatchlistsService } from '../../core/watchlists/watchlists.service';
import { withFavorite } from './watchlist-lists';
import { favoriteWatchlistErrorMessage } from './watchlist-messages';
import { WatchlistPage } from './watchlist-page';
import { withMember } from './with-member';

/** The star of a whole watchlist (the stars of single stocks are in WatchlistFavoriteSymbols). */
export class WatchlistListStars {
  /** Watchlist IDs with a favorite PATCH in flight, so a double click cannot send conflicting updates. */
  readonly inFlight = signal<ReadonlySet<string>>(new Set());

  constructor(
    private readonly service: WatchlistsService,
    private readonly page: WatchlistPage,
  ) {}

  /**
   * Star click: saves the new value with PATCH /api/v1/watchlists/{id}/favorite (USA and India).
   * The star flips immediately and is reverted if the request fails.
   */
  toggle(watchlist: WatchlistGroup): void {
    if (!watchlist.id || this.inFlight().has(watchlist.id)) {
      return;
    }
    const isFavorite = watchlist.isFavorite !== true;
    this.inFlight.update((ids) => withMember(ids, watchlist.id, true));
    this.setLocally(watchlist.id, isFavorite);
    this.service.setFavorite(watchlist.id, isFavorite, currentUserId()).subscribe({
      next: (saved) => {
        this.inFlight.update((ids) => withMember(ids, watchlist.id, false));
        this.setLocally(watchlist.id, saved.isFavorite === true);
        this.page.setStatus(saved.isFavorite ? `${watchlist.name} added to favorites.` : `${watchlist.name} removed from favorites.`);
      },
      error: (error: unknown) => {
        this.inFlight.update((ids) => withMember(ids, watchlist.id, false));
        this.setLocally(watchlist.id, !isFavorite);
        console.error('[Watchlists] Failed to update favorite', error);
        this.page.setStatus(favoriteWatchlistErrorMessage(error, watchlist.name));
      },
    });
  }

  private setLocally(watchlistId: string, isFavorite: boolean): void {
    // The row keeps its place: the dropdown must not jump under the pointer, and the user's own order wins.
    this.page.setLists(withFavorite(this.page.lists(), watchlistId, isFavorite));
  }
}
