import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { ProfileService } from '../auth/profile.service';
import { currentUserId } from '../auth/current-user';
import { CryptoCatalogService } from '../crypto/crypto-catalog.service';
import { MutualFundPurchasesService } from '../mutual-funds/mutual-fund-purchases.service';
import { MutualFundSalesService } from '../mutual-funds/mutual-fund-sales.service';
import { PreferencesService } from '../preferences/preferences.service';
import { GoalsService } from '../portfolio/goals.service';
import { PortfolioEntriesService } from '../portfolio/portfolio-entries.service';
import { StockHoldingsService } from '../portfolio/stock-holdings.service';
import { StockSalesService } from '../portfolio/stock-sales.service';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { WatchlistsService } from '../watchlists/watchlists.service';

const MARKETS: readonly WatchlistMarket[] = ['US', 'India'];

/** What "Download my data" writes: the person's own records, each part as the service holds it. */
export interface DataExport {
  exportedAt: string;
  /** Parts that could not be read this time, by name; the file still holds the others. */
  unavailable: string[];
  profile: unknown;
  settings: unknown;
  portfolioEntries: Partial<Record<WatchlistMarket, unknown>>;
  stockHoldings: Partial<Record<WatchlistMarket, unknown>>;
  stockSales: Partial<Record<WatchlistMarket, unknown>>;
  goals: unknown;
  mutualFundPurchases: unknown;
  mutualFundSales: unknown;
  watchlists: Partial<Record<WatchlistMarket, unknown>>;
  crypto: unknown;
}

/**
 * Gathers everything the signed-in person owns, read through the same services and calls as the pages (so only their own
 * data, by their token), for a privacy request or a backup. A part that fails is left out and named, not fatal.
 */
@Injectable({ providedIn: 'root' })
export class DataExportService {
  private readonly profile = inject(ProfileService);
  private readonly preferences = inject(PreferencesService);
  private readonly entries = inject(PortfolioEntriesService);
  private readonly holdings = inject(StockHoldingsService);
  private readonly stockSales = inject(StockSalesService);
  private readonly goals = inject(GoalsService);
  private readonly mutualFundPurchases = inject(MutualFundPurchasesService);
  private readonly mutualFundSales = inject(MutualFundSalesService);
  private readonly watchlists = inject(WatchlistsService);
  private readonly crypto = inject(CryptoCatalogService);

  collect(): Observable<DataExport> {
    const userId = currentUserId();
    const unavailable: string[] = [];
    const part = <T>(name: string, source: Observable<T>): Observable<T | null> =>
      source.pipe(
        catchError(() => {
          unavailable.push(name);
          return of(null);
        }),
      );
    const byMarket = <T>(
      name: string,
      read: (market: WatchlistMarket) => Observable<T>,
    ): Observable<Partial<Record<WatchlistMarket, T | null>>> =>
      forkJoin(MARKETS.map((market) => part(`${name} (${market})`, read(market)))).pipe(
        map(
          (results) =>
            Object.fromEntries(MARKETS.map((market, index) => [market, results[index]])) as Partial<Record<WatchlistMarket, T | null>>,
        ),
      );

    return forkJoin({
      profile: part('profile', this.profile.getProfile()),
      settings: part('settings', this.preferences.load()),
      portfolioEntries: byMarket('portfolio entries', (market) => this.entries.getSummary(userId, market)),
      stockHoldings: byMarket('stock holdings', (market) => this.holdings.listHoldings(userId, market)),
      stockSales: byMarket('stock sales', (market) => this.stockSales.listSales(market)),
      goals: part('goals', this.goals.listGoals()),
      mutualFundPurchases: part('mutual fund purchases', this.mutualFundPurchases.listPurchases()),
      mutualFundSales: part('mutual fund sales', this.mutualFundSales.listSales()),
      watchlists: byMarket('watchlists', (market) => this.watchlists.getWatchlists(market)),
      crypto: part('crypto', this.crypto.getCatalog()),
    }).pipe(map((data) => ({ exportedAt: new Date().toISOString(), unavailable: [...unavailable].sort(), ...data })));
  }
}
