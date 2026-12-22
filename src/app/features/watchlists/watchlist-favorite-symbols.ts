import { signal } from '@angular/core';
import { concatMap, from } from 'rxjs';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { ApiWatchlist, WatchlistsService } from '../../core/watchlists/watchlists.service';
import { clearStoredFavorites, readStoredFavorites } from './stored-favorites';
import { withMember } from './with-member';
import { favoriteSymbolsOf } from './watchlist-lists';

/** What the favorite stocks need from the page that owns them. */
export interface FavoriteSymbolsHost {
  market(): WatchlistMarket;
  /** Called when the last favorite of the market was removed while the Favorites list was open: it has nothing left to show. */
  favoritesEmptied(): void;
  /** Every symbol of every list, to drop stored favorites that are in no list any more. */
  listedSymbols(): Set<string>;
  setStatus(message: string): void;
}

/** The starred stocks of both markets: shows a star at once, saves it, and puts it back when saving fails. */
export class WatchlistFavoriteSymbols {
  readonly byMarket = signal<Record<WatchlistMarket, ReadonlySet<string>>>({ US: new Set(), India: new Set() });
  /** Stocks with a favorite request in flight, so a double click cannot send conflicting updates. */
  private readonly inFlight = new Set<string>();

  constructor(
    private readonly service: WatchlistsService,
    private readonly host: FavoriteSymbolsHost,
  ) {}

  /** The stars the lists of this market came with. */
  load(market: WatchlistMarket, response: ApiWatchlist[]): void {
    this.byMarket.update((all) => ({ ...all, [market]: favoriteSymbolsOf(response) }));
  }

  /** Shows the new star at once and saves it in the database; it is put back if saving fails. */
  toggle(symbol: string): void {
    const market = this.host.market();
    const requestKey = `${market}:${symbol}`;
    if (this.inFlight.has(requestKey)) {
      return;
    }
    const isFavorite = !this.byMarket()[market].has(symbol);
    this.inFlight.add(requestKey);
    this.mark(market, symbol, isFavorite);
    this.host.setStatus(`${symbol} ${isFavorite ? 'added to' : 'removed from'} favorites.`);
    this.service.setStockFavorite(market, symbol, isFavorite, currentUserId()).subscribe({
      next: () => this.inFlight.delete(requestKey),
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to save favorite ${symbol} (${market})`, error);
        this.inFlight.delete(requestKey);
        this.mark(market, symbol, !isFavorite);
        this.host.setStatus(`The favorite for ${symbol} could not be saved.`);
      },
    });
  }

  /**
   * Moves favorites that older versions kept only in this browser into the database. Stocks no longer in any
   * watchlist are dropped. The browser copy stays until every save succeeds, so a failure is retried next time.
   */
  saveStored(market: WatchlistMarket): void {
    const stored = readStoredFavorites(market);
    if (!stored.length) {
      return;
    }
    const listed = this.host.listedSymbols();
    const pending = stored.filter((symbol) => listed.has(symbol) && !this.byMarket()[market].has(symbol));
    this.byMarket.update((all) => ({ ...all, [market]: new Set([...all[market], ...pending]) }));
    from(pending)
      .pipe(concatMap((symbol) => this.service.setStockFavorite(market, symbol, true, currentUserId())))
      .subscribe({
        complete: () => clearStoredFavorites(market),
        error: (error: unknown) => {
          console.error(`[Watchlists] Failed to move browser favorites (${market}) to the database`, error);
          this.host.setStatus('Some favorite stocks are not saved yet. They will be saved on a later visit.');
        },
      });
  }

  private mark(market: WatchlistMarket, symbol: string, isFavorite: boolean): void {
    const favorites = withMember(this.byMarket()[market], symbol, isFavorite);
    this.byMarket.update((all) => ({ ...all, [market]: favorites }));
    if (this.host.market() === market && favorites.size === 0) {
      this.host.favoritesEmptied();
    }
  }
}
