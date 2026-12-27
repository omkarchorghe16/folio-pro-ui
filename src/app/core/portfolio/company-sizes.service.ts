import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { IndiaMarketService } from '../market/india-market.service';
import { UsMarketService } from '../market/us-market.service';
import { WatchlistMarket } from './wealth.models';

/** The market value of companies, in the market's own currency, from the combined market data of folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class CompanySizesService {
  private readonly usMarketService = inject(UsMarketService);
  private readonly indiaMarketService = inject(IndiaMarketService);

  /** Emits the saved values by symbol, then again while missing ones are fetched. Unknown companies are left out. */
  watch(market: WatchlistMarket, symbols: readonly string[]): Observable<ReadonlyMap<string, number>> {
    if (!symbols.length) {
      return of(new Map());
    }
    // India's market value is part of the company profile, which is only fetched with the details.
    const values: Observable<[string, unknown][]> =
      market === 'India'
        ? this.indiaMarketService
            .watchMarketData(symbols, true)
            .pipe(map(({ rows }) => rows.map((row) => [row.symbol, row.company?.value['marketCap']])))
        : this.usMarketService
            .watchMarketData(symbols, true)
            .pipe(map(({ rows }) => rows.map((row) => [row.symbol, row.marketCap?.value])));
    return values.pipe(
      map(
        (pairs) =>
          new Map(
            pairs.flatMap(([symbol, value]): [string, number][] =>
              typeof value === 'number' && value > 0 ? [[symbol.trim().toUpperCase(), value]] : [],
            ),
          ),
      ),
    );
  }
}
