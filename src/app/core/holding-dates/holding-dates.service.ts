import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter, switchMap, tap } from 'rxjs';
import { BrowserStore, browserStore } from '../../shared/state/browser-store';
import { AuthService } from '../auth/auth.service';
import { currentUserId } from '../auth/current-user';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { StockDates, StockDatesService } from '../market/stock-dates.service';
import { StockHolding } from '../portfolio/stock-holdings.models';
import { StockHoldingsService } from '../portfolio/stock-holdings.service';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { UpcomingDate, bySoonest, upcomingDates } from './upcoming-dates';

const REFRESH_MILLISECONDS = 30 * 60_000;
const MARKETS: readonly WatchlistMarket[] = ['US', 'India'];

interface MarketDates {
  holdings: StockHolding[];
  rows: ReadonlyMap<string, StockDates>;
  isLoading: boolean;
  isFailed: boolean;
}

interface Seen {
  keys: string[];
}

/**
 * The coming dates of the stocks and ETFs the person holds now, never of a watchlist. The app component starts it once; it
 * asks when a page opens, at most every half hour. The bell in the top bar, the dashboard and the Portfolio page read it.
 */
@Injectable({ providedIn: 'root' })
export class HoldingDatesService {
  private readonly auth = inject(AuthService);
  private readonly features = inject(FeatureFlagsService);
  private readonly holdingsService = inject(StockHoldingsService);
  private readonly datesService = inject(StockDatesService);
  private readonly router = inject(Router);

  private readonly markets = signal<Partial<Record<WatchlistMarket, MarketDates>>>({});
  private readonly requests = new Map<WatchlistMarket, Subscription>();
  /** Made for the signed-in account, so it is made again when another person signs in. */
  private readonly seen = signal<BrowserStore<Seen> | null>(null);
  private loadedAt = 0;

  /** Whether the person's role may see their holdings at all. */
  readonly isAllowed = computed(() => this.allowedMarkets().length > 0);
  readonly upcoming = computed<UpcomingDate[]>(() =>
    MARKETS.flatMap((market) => {
      const loaded = this.markets()[market];
      return loaded ? upcomingDates(market, loaded.holdings, [...loaded.rows.values()], new Date()) : [];
    }).sort(bySoonest),
  );
  readonly near = computed(() => this.upcoming().filter(({ isNear }) => isNear));
  readonly unseen = computed(() => {
    const keys = new Set(this.seen()?.value().keys);
    return this.near().filter(({ key }) => !keys.has(key));
  });
  readonly isLoading = computed(() => this.some(({ isLoading }) => isLoading));
  readonly isFailed = computed(() => this.some(({ isFailed }) => isFailed));
  /** Held stocks whose announced dates could not be read. */
  readonly unknownSymbols = computed(() =>
    Object.values(this.markets()).flatMap(({ rows, isLoading }) =>
      isLoading ? [] : [...rows.values()].filter(({ isKnown }) => !isKnown).map(({ symbol }) => symbol),
    ),
  );

  constructor() {
    effect(() => {
      if (!this.auth.isSignedIn()) {
        untracked(() => this.clear());
      }
    });
  }

  start(): void {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.loadIfOld());
    // The first page may already be open.
    if (this.router.navigated) {
      this.loadIfOld();
    }
  }

  load(): void {
    this.loadedAt = Date.now();
    this.seen.set(browserStore<Seen>('seen-holding-dates', { keys: [] }));
    this.allowedMarkets().forEach((market) => this.loadMarket(market));
  }

  /** A holding was added, sold or removed. Does nothing before the first load, which reads the new holdings anyway. */
  holdingsChanged(market: WatchlistMarket, symbols: readonly string[]): void {
    const loaded = untracked(this.markets)[market];
    const known = loaded?.holdings.map(({ symbol }) => symbol).sort();
    if (loaded && !loaded.isLoading && known?.join() !== [...symbols].sort().join()) {
      this.loadMarket(market);
    }
  }

  nearOf(market: WatchlistMarket, symbol: string): UpcomingDate | undefined {
    return this.near().find((one) => one.market === market && one.symbol === symbol);
  }

  /** Takes the count off the bell, in this browser. Dates that are over are forgotten. */
  markSeen(): void {
    const keys = this.near().map(({ key }) => key);
    this.seen()?.update(() => ({ keys }));
  }

  private loadIfOld(): void {
    if (this.auth.isSignedIn() && currentUserId() && Date.now() - this.loadedAt >= REFRESH_MILLISECONDS) {
      this.load();
    }
  }

  private allowedMarkets(): WatchlistMarket[] {
    return MARKETS.filter((market) => ['dashboard', 'portfolio'].some((page) => this.features.allowsMarket(page, market)));
  }

  private loadMarket(market: WatchlistMarket): void {
    this.requests.get(market)?.unsubscribe();
    this.change(market, { isLoading: true, isFailed: false });
    this.requests.set(
      market,
      this.holdingsService
        .listHoldings(currentUserId(), market)
        .pipe(
          tap((holdings) => this.change(market, { holdings })),
          switchMap((holdings) =>
            this.datesService.watch(
              market,
              holdings.map(({ symbol }) => symbol),
            ),
          ),
        )
        .subscribe({
          next: ({ rows, refreshing }) =>
            this.change(market, { rows: new Map(rows.map((row) => [row.symbol, row])), isLoading: refreshing.length > 0 }),
          error: (error: unknown) => {
            console.error(`[Holding dates] Could not load the ${market} dates`, error);
            this.change(market, { isLoading: false, isFailed: true });
          },
          complete: () => this.change(market, { isLoading: false }),
        }),
    );
  }

  private change(market: WatchlistMarket, part: Partial<MarketDates>): void {
    this.markets.update((all) => ({
      ...all,
      [market]: { holdings: [], rows: new Map(), isLoading: false, isFailed: false, ...all[market], ...part },
    }));
  }

  private some(check: (market: MarketDates) => boolean): boolean {
    return Object.values(this.markets()).some(check);
  }

  private clear(): void {
    this.requests.forEach((request) => request.unsubscribe());
    this.requests.clear();
    this.markets.set({});
    this.seen.set(null);
    this.loadedAt = 0;
  }
}
