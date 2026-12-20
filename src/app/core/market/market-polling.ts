import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable, catchError, expand, from, mergeMap, switchMap, timer } from 'rxjs';

/** One value from folio-market-feed-svc with the provider it came from and when that data was saved (ISO, UTC). */
export interface MarketValue<T> {
  value: T;
  source: string;
  asOf?: string | null;
}

/** The other saved company facts. Field names match the watchlist column keys; missing ones are left out. */
export type CompanyFacts = Readonly<Record<string, string | number | boolean>>;

export interface MarketResponse<Row extends { symbol: string }> {
  rows: Row[];
  /** Symbols the service is still refreshing in the background. */
  refreshing: string[];
}

export const REFRESH_POLL_MILLISECONDS = 5_000;
/** Stop checking after about 15 minutes; a long list never loaded before can take several. */
export const REFRESH_POLL_LIMIT = 180;
/** The service accepts this many symbols per request. */
const SYMBOLS_PER_REQUEST = 500;

/**
 * Asks a combined market data endpoint: emits the saved data at once, then again while the service is still
 * refreshing some symbols. Fails only when a first request fails. Unsubscribing stops the checks.
 */
export function watchMarket<Row extends { symbol: string }>(
  http: HttpClient,
  url: string,
  symbols: readonly string[],
  details: boolean,
): Observable<MarketResponse<Row>> {
  const batches: string[][] = [];
  for (let start = 0; start < symbols.length; start += SYMBOLS_PER_REQUEST) {
    batches.push(symbols.slice(start, start + SYMBOLS_PER_REQUEST));
  }
  return from(batches).pipe(
    mergeMap((batch) => {
      const request = http.post<MarketResponse<Row>>(url, { symbols: batch, details });
      return request.pipe(
        expand((response, index) =>
          response.refreshing.length && index < REFRESH_POLL_LIMIT
            ? timer(REFRESH_POLL_MILLISECONDS).pipe(
                switchMap(() => request),
                catchError((error: unknown) => {
                  console.error(`[Market data] Could not check ${url} for refreshed data`, error);
                  return EMPTY;
                }),
              )
            : EMPTY,
        ),
      );
    }),
  );
}
