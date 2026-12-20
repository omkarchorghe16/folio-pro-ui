import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, scan, startWith, switchMap, tap } from 'rxjs';
import { HoldingPricesService } from '../../core/portfolio/holding-prices.service';
import { HoldingPrice, StockHolding } from '../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../core/portfolio/stock-holdings.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { toHoldingRow } from './holding-calculations';
import { HoldingsState } from './sector-allocation-calculations';
import { currentUserId } from '../../core/auth/current-user';

/** One country's holdings with their prices, for a page without the holdings table (which has its own). */
@Injectable({ providedIn: 'root' })
export class HoldingStatesService {
  private readonly stockHoldingsService = inject(StockHoldingsService);
  private readonly holdingPricesService = inject(HoldingPricesService);

  /** Failures are states, not errors. */
  watch(market: WatchlistMarket): Observable<HoldingsState> {
    return this.stockHoldingsService.listHoldings(currentUserId(), market).pipe(
      switchMap((holdings) => this.priced(market, holdings)),
      catchError(() => of<HoldingsState>({ rows: [], loading: false, failed: true })),
    );
  }

  private priced(market: WatchlistMarket, holdings: StockHolding[]): Observable<HoldingsState> {
    let latest: ReadonlyMap<string, HoldingPrice> = new Map();
    const state = (pricing: boolean): HoldingsState => ({
      rows: holdings.map((holding) => toHoldingRow(holding, latest.get(holding.symbol))),
      loading: false,
      failed: false,
      pricing,
    });
    return this.holdingPricesService
      .getPrices(
        market,
        holdings.map((holding) => holding.symbol),
      )
      .pipe(
        scan(
          (known, prices) => new Map([...known, ...prices.map((price): [string, HoldingPrice] => [price.symbol, price])]),
          new Map<string, HoldingPrice>(),
        ),
        tap((known) => (latest = known)),
        map(() => state(false)),
        catchError(() => of(state(false))),
        startWith(state(true)),
      );
  }
}
