import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { IndiaMarketService } from '../../core/market/india-market.service';
import { MarketResponse } from '../../core/market/market-polling';
import { TapetideProfileService, TapetideStatus } from '../../core/market/tapetide-profile.service';
import { UsMarketService } from '../../core/market/us-market.service';
import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { indiaApiSymbol } from '../../shared/utils/india-symbol';
import { applyIndiaMarketRow, indiaMarketErrorMessage, indiaSymbols } from './market-data/india-market-data';
import { applyUsMarketRow, usMarketErrorMessage, usSymbols } from './market-data/us-market-data';
import { withMarketRows } from './watchlist-lists';

/** What the market data loader needs from the page that owns it. */
export interface MarketDataHost {
  market(): WatchlistMarket;
  /** The items of the selected watchlist. */
  items(): WatchlistItem[];
  isLoadingLists(): boolean;
  lists(): WatchlistGroup[];
  setLists(lists: WatchlistGroup[]): void;
  status(): string;
  setStatus(message: string): void;
}

/**
 * The selected list's market data: asks folio-market-feed-svc for the saved values at once, follows the checks while the
 * service refreshes stale ones, and writes each answer into every list that holds the symbol. It also follows whether
 * Tapetide (India) is paused.
 */
export class WatchlistMarketData {
  readonly isLoadingProfiles = signal(false);
  /** Null until GET /api/india/tapetide/status answers; available=false while the backend has paused Tapetide. */
  readonly tapetideStatus = signal<TapetideStatus | null>(null);
  private subscription?: Subscription;
  private tapetideSubscription?: Subscription;
  /** The last progress note, so it can be replaced or cleared without touching other messages. */
  private note = '';

  constructor(
    private readonly host: MarketDataHost,
    private readonly usMarketService: UsMarketService,
    private readonly indiaMarketService: IndiaMarketService,
    private readonly tapetideProfileService: TapetideProfileService,
  ) {}

  /**
   * Loads market data for the selected watchlist. Runs whenever watchlists load or the selection changes. The data
   * arrives merged from folio-market-feed-svc: saved values at once, then again while it refreshes stale ones.
   */
  load(): void {
    this.subscription?.unsubscribe();
    this.showNote('');
    this.isLoadingProfiles.set(false);
    if (this.host.isLoadingLists()) {
      return;
    }
    if (this.host.market() === 'India') {
      this.loadTapetideStatus();
      this.watch(
        indiaSymbols(this.host.items()),
        (symbols) => this.indiaMarketService.watchMarketData(symbols, true),
        (response) => this.applyRows('India', response, indiaApiSymbol, applyIndiaMarketRow),
        indiaMarketErrorMessage,
      );
      return;
    }
    this.watch(
      usSymbols(this.host.items()),
      (symbols) => this.usMarketService.watchMarketData(symbols, true),
      (response) => this.applyRows('US', response, (symbol) => symbol.trim().toUpperCase(), applyUsMarketRow),
      usMarketErrorMessage,
    );
  }

  destroy(): void {
    this.subscription?.unsubscribe();
    this.tapetideSubscription?.unsubscribe();
  }

  /** Follows one market's data for these symbols, showing how many are still being refreshed. */
  private watch<Row extends { symbol: string }>(
    symbols: string[],
    watch: (symbols: string[]) => Observable<MarketResponse<Row>>,
    apply: (response: MarketResponse<Row>) => void,
    errorMessage: (error: unknown) => string,
  ): void {
    if (!symbols.length) {
      return;
    }
    const received = new Set<string>();
    this.isLoadingProfiles.set(true);
    this.subscription = watch(symbols).subscribe({
      next: (response) => {
        this.isLoadingProfiles.set(false);
        response.rows.forEach((row) => received.add(row.symbol));
        apply(response);
        const refreshing = response.refreshing.length;
        this.showNote(refreshing ? `Showing saved data while ${refreshing} stocks are refreshed.` : '');
      },
      error: (error: unknown) => {
        console.error(`[Market data] Unable to load ${this.host.market()} data`, error);
        this.isLoadingProfiles.set(false);
        this.host.setStatus(errorMessage(error));
      },
      complete: () => {
        const missing = symbols.filter((symbol) => !received.has(symbol)).length;
        if (missing) {
          this.showNote(`No market data yet for ${missing} stocks. Open the list again later.`);
        }
        if (this.host.market() === 'India') {
          // The refresh may have paused Tapetide.
          this.loadTapetideStatus();
        }
      },
    });
  }

  /** Fills every list of the market that holds a returned symbol. */
  private applyRows<Row extends { symbol: string }>(
    market: WatchlistMarket,
    response: MarketResponse<Row>,
    key: (symbol: string) => string,
    apply: (item: WatchlistItem, row: Row) => WatchlistItem,
  ): void {
    this.host.setLists(withMarketRows(this.host.lists(), market, response.rows, key, apply));
  }

  /** Shows or clears a progress note, leaving any other message on screen. */
  private showNote(note: string): void {
    if (!this.host.status() || this.host.status() === this.note) {
      this.host.setStatus(note);
    }
    this.note = note;
  }

  private loadTapetideStatus(): void {
    this.tapetideSubscription?.unsubscribe();
    this.tapetideSubscription = this.tapetideProfileService.getStatus().subscribe({
      next: (status) => {
        this.tapetideStatus.set(status);
      },
      error: (error: unknown) => console.error('[Tapetide] Failed to load status', error),
    });
  }
}
