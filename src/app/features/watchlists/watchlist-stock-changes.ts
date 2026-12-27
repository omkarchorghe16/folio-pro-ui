import { HttpErrorResponse } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistGroup, WatchlistItem } from '../../core/portfolio/wealth.models';
import { saveStocksErrorMessage } from '../../core/watchlists/save-stocks-error';
import { WatchlistsService } from '../../core/watchlists/watchlists.service';
import { isSavedListId, withItemsAdded, withoutItem } from './watchlist-lists';
import { removeStockErrorMessage } from './watchlist-messages';
import { WatchlistPage } from './watchlist-page';
import { withMember } from './with-member';

interface StockChangesPage extends WatchlistPage {
  selected(): WatchlistGroup;
  isFavoritesList(): boolean;
  loadMarketData(): void;
}

/** Adding stocks to the selected watchlist (the Add stocks popup) and removing one from it. */
export class WatchlistStockChanges {
  readonly dialogOpen = signal(false);
  readonly message = signal('');
  readonly isSaving = signal(false);
  /** Stocks with a delete request in flight, so a double click cannot send two deletes. */
  readonly deleting = signal<ReadonlySet<string>>(new Set());
  /** The stock or ETF the popup asks about, with its list; null while the popup is closed. */
  readonly toRemove = signal<{ item: WatchlistItem; watchlist: WatchlistGroup } | null>(null);

  constructor(
    private readonly service: WatchlistsService,
    private readonly page: StockChangesPage,
  ) {}

  openDialog(): void {
    if (this.page.isFavoritesList()) {
      this.page.setStatus('Select a watchlist before adding stocks.');
      return;
    }
    this.message.set('');
    this.dialogOpen.set(true);
  }

  closeDialog(): void {
    if (this.isSaving()) {
      return;
    }
    this.dialogOpen.set(false);
    this.message.set('');
  }

  add(stagedStocks: WatchlistItem[]): void {
    if (this.page.isFavoritesList() || stagedStocks.length === 0 || this.isSaving()) {
      return;
    }
    this.saveToServer(stagedStocks);
  }

  /**
   * Saves the pending stocks to the selected watchlist in the database (all or none), then adds the saved rows
   * to the table and loads their market data. On failure the dialog stays open.
   */
  private saveToServer(stagedStocks: WatchlistItem[]): void {
    const watchlist = this.page.selected();
    if (!isSavedListId(watchlist.id)) {
      this.message.set('This watchlist exists only in this session, so stocks cannot be saved to it.');
      return;
    }
    // The name column holds 160 characters; a few US security names are longer.
    const items = stagedStocks.map((stock) => ({
      symbol: stock.symbol,
      name: stock.name.slice(0, 160),
    }));
    const market = this.page.market();
    this.isSaving.set(true);
    this.message.set('');
    this.service.addItems(market, watchlist.id, items, currentUserId()).subscribe({
      next: (saved) => {
        this.isSaving.set(false);
        this.page.setLists(
          withItemsAdded(
            this.page.lists(),
            watchlist.id,
            saved.map((item) => ({ symbol: item.symbol, name: item.name })),
          ),
        );
        this.dialogOpen.set(false);
        this.page.setStatus(`${saved.length} ${saved.length === 1 ? 'stock' : 'stocks'} saved to ${watchlist.name}.`);
        this.page.loadMarketData();
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to save stocks to ${market} watchlist ${watchlist.id}`, error);
        this.isSaving.set(false);
        this.message.set(saveStocksErrorMessage(error));
      },
    });
  }

  /** Delete is offered only on saved watchlists (not Favorites, which mixes lists, nor session-only lists). */
  readonly canDelete = computed(() => !this.page.isFavoritesList() && isSavedListId(this.page.selected().id));

  /** Opens the popup that asks before the stock is deleted. */
  askRemove(item: WatchlistItem): void {
    if (this.canDelete() && !this.deleting().has(item.symbol)) {
      this.toRemove.set({ item, watchlist: this.page.selected() });
    }
  }

  cancelRemove(): void {
    this.toRemove.set(null);
  }

  /** The person confirmed: deletes the stock from the watchlist in the database, then from the table. */
  confirmRemove(): void {
    const target = this.toRemove();
    if (!target) {
      return;
    }
    this.toRemove.set(null);
    const { item, watchlist } = target;
    this.deleting.update((symbols) => withMember(symbols, item.symbol, true));
    const market = this.page.market();
    this.service.removeItem(market, watchlist.id, item.symbol, currentUserId()).subscribe({
      next: () => {
        this.deleting.update((symbols) => withMember(symbols, item.symbol, false));
        this.drop(watchlist.id, item.symbol);
        this.page.setStatus(`${item.symbol} removed from ${watchlist.name}.`);
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to remove ${item.symbol} from ${market} watchlist ${watchlist.id}`, error);
        this.deleting.update((symbols) => withMember(symbols, item.symbol, false));
        if (error instanceof HttpErrorResponse && error.status === 404) {
          // Already gone on the server (e.g. deleted in another tab): match the table to the database.
          this.drop(watchlist.id, item.symbol);
          this.page.setStatus(`${item.symbol} was no longer in ${watchlist.name}; the table has been updated.`);
          return;
        }
        this.page.setStatus(removeStockErrorMessage(error, item.symbol, watchlist.name));
      },
    });
  }

  private drop(watchlistId: string, symbol: string): void {
    this.page.setLists(withoutItem(this.page.lists(), watchlistId, symbol));
  }
}
