import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EMPTY, Observable, catchError, expand, switchMap, timer } from 'rxjs';

/** One value from folio-market-feed-svc with the provider it came from and when that data was saved (ISO, UTC). */
export interface MarketValue<T> {
  value: T;
  source: string;
  asOf?: string | null;
}

/** The merged fields of one US symbol that the app uses. A value no provider has is left out. */
export interface UsMarketRow {
  symbol: string;
  price?: MarketValue<number>;
  changePercentage?: MarketValue<number>;
}

export interface UsMarketResponse {
  rows: UsMarketRow[];
  /** Symbols the service is still refreshing in the background. */
  refreshing: string[];
}

export const REFRESH_POLL_MILLISECONDS = 3_000;
/** Give up waiting for the background refresh after about two minutes; saved values stay on screen. */
export const REFRESH_POLL_LIMIT = 40;

/**
 * Combined US market data from folio-market-feed-svc (port 8082, dev proxy at /api/market). The service chooses
 * between providers; this app does not merge values itself.
 */
@Injectable({ providedIn: 'root' })
export class UsMarketService {
  private readonly marketUrl = '/api/market/us';

  constructor(private readonly http: HttpClient) {}

  /**
   * Emits the saved data at once, then again while the service is still refreshing some symbols. `details` also asks
   * for ratios and company profiles. Fails only when the first request fails.
   */
  watchMarketData(symbols: readonly string[], details = false): Observable<UsMarketResponse> {
    const request = this.http.post<UsMarketResponse>(this.marketUrl, { symbols, details });
    return request.pipe(
      expand((response, index) => response.refreshing.length && index < REFRESH_POLL_LIMIT
        ? timer(REFRESH_POLL_MILLISECONDS).pipe(
          switchMap(() => request),
          catchError((error: unknown) => {
            console.error('[US market] Could not check for refreshed data', error);
            return EMPTY;
          }),
        )
        : EMPTY),
    );
  }
}
