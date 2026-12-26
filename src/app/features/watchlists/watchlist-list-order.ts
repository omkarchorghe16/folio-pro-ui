import { Subscription } from 'rxjs';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistsService } from '../../core/watchlists/watchlists.service';
import { arrangeLike, reorderWithin } from '../../shared/utils/list-order';
import { WatchlistPage } from './watchlist-page';

/** The order of the watchlists in the dropdown and the favorites bar, dragged by the person and saved. */
export class WatchlistListOrder {
  /** The ids in the order the backend has saved (or listed) them; the dropdown goes back to it when saving fails. */
  private saved: string[] = [];
  private saving?: Subscription;

  constructor(
    private readonly service: WatchlistsService,
    private readonly page: WatchlistPage,
  ) {}

  /** The lists as the backend sent them. */
  loaded(ids: string[]): void {
    this.saved = ids;
  }

  /** Shows the lists in the order of these ids, as the dropdown moves them. */
  show(ids: string[]): void {
    this.page.setLists(arrangeLike(this.page.lists(), ids, (watchlist) => watchlist.id));
  }

  /** Favorites dragged among themselves keep the places they have in the whole list, so other lists stay put. */
  showFavorites(favoriteIds: string[]): void {
    this.show(
      reorderWithin(
        this.page.lists().map((watchlist) => watchlist.id),
        favoriteIds,
      ),
    );
  }

  /** Saves the order shown; the latest order wins. If saving fails, the dropdown goes back to the saved order. */
  save(): void {
    this.saving?.unsubscribe();
    const ids = this.page.lists().map((watchlist) => watchlist.id);
    this.saving = this.service.saveWatchlistOrder(this.page.market(), ids, currentUserId()).subscribe({
      next: () => {
        this.saved = ids;
      },
      error: (error: unknown) => {
        console.error('[Watchlists] Failed to save the watchlist order', error);
        this.page.setLists(arrangeLike(this.page.lists(), this.saved, (watchlist) => watchlist.id));
        this.page.setStatus('The new watchlist order could not be saved.');
      },
    });
  }

  destroy(): void {
    this.saving?.unsubscribe();
  }
}
