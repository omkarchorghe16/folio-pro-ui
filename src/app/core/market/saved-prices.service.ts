import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of } from 'rxjs';
import { ResearchMarket } from '../sectors/sector-research.models';

/** The service takes at most this many symbols in one call. */
const SYMBOLS_PER_CALL = 500;

export interface SavedPrice {
  symbol: string;
  price: number;
  /** From the previous close, in percent; missing when not known. */
  changePercentage?: number;
  /** The trading day of the price (yyyy-mm-dd). It can be days ago, so show it. */
  priceDate: string;
}

/** The last saved prices of many symbols, from folio-market-feed-svc. Starts no refresh and uses no provider's quota. */
@Injectable({ providedIn: 'root' })
export class SavedPricesService {
  private readonly http = inject(HttpClient);

  listSavedPrices(market: ResearchMarket, symbols: readonly string[]): Observable<SavedPrice[]> {
    const calls: Observable<SavedPrice[]>[] = [];
    for (let start = 0; start < symbols.length; start += SYMBOLS_PER_CALL) {
      calls.push(
        this.http.post<SavedPrice[]>(`/api/market/${market.toLowerCase()}/saved-prices`, {
          symbols: symbols.slice(start, start + SYMBOLS_PER_CALL),
        }),
      );
    }
    return calls.length ? forkJoin(calls).pipe(map((parts) => parts.flat())) : of([]);
  }
}
