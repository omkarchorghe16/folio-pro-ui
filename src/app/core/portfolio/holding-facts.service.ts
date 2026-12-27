import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { IndiaMarketService } from '../market/india-market.service';
import { UsMarketService } from '../market/us-market.service';
import { WatchlistMarket } from './wealth.models';

/** What is known about one holding besides its price, in the market's own currency; missing values are null. */
export interface HoldingFacts {
  /** For an ETF this is the size of the fund, not of the companies in it. */
  marketCap: number | null;
  /** US only. */
  beta: number | null;
  week52High: number | null;
  week52Low: number | null;
}

/** Facts about held stocks and ETFs from the combined market data of folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class HoldingFactsService {
  private readonly usMarketService = inject(UsMarketService);
  private readonly indiaMarketService = inject(IndiaMarketService);

  /** Emits the saved facts by symbol, then again while missing ones are fetched. */
  watch(market: WatchlistMarket, symbols: readonly string[]): Observable<ReadonlyMap<string, HoldingFacts>> {
    if (!symbols.length) {
      return of(new Map());
    }
    // India's facts are part of the company profile, which is only fetched with the details.
    const facts: Observable<[string, HoldingFacts][]> =
      market === 'India'
        ? this.indiaMarketService.watchMarketData(symbols, true).pipe(
            map(({ rows }) =>
              rows.map(({ symbol, company }) => [
                symbol,
                {
                  marketCap: positive(company?.value['marketCap']),
                  beta: null,
                  week52High: positive(company?.value['week52High']),
                  week52Low: positive(company?.value['week52Low']),
                },
              ]),
            ),
          )
        : this.usMarketService.watchMarketData(symbols, true).pipe(
            map(({ rows }) =>
              rows.map((row) => [
                row.symbol,
                {
                  marketCap: positive(row.marketCap?.value),
                  beta: typeof row.beta?.value === 'number' ? row.beta.value : null,
                  week52High: positive(row.week52High?.value),
                  week52Low: positive(row.week52Low?.value),
                },
              ]),
            ),
          );
    return facts.pipe(map((pairs) => new Map(pairs.map(([symbol, value]) => [symbol.trim().toUpperCase(), value]))));
  }
}

function positive(value: unknown): number | null {
  return typeof value === 'number' && value > 0 ? value : null;
}
