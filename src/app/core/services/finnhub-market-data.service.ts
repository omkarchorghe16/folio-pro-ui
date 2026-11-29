import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, concatMap, filter, from, map, of } from 'rxjs';

/** Row returned by folio-market-feed-svc (finnhub_market_data). */
export interface FinnhubMarketData {
  symbol: string;
  price?: number | null;
  change?: number | null;
  changePercentage?: number | null;
  open?: number | null;
  dayHigh?: number | null;
  dayLow?: number | null;
  previousClose?: number | null;
  companyName?: string | null;
  exchange?: string | null;
  industry?: string | null;
  website?: string | null;
  marketCap?: number | null;
  peRatio?: number | null;
  eps?: number | null;
  beta?: number | null;
  week52High?: number | null;
  week52Low?: number | null;
  /** When folio-market-feed-svc saved the price (server local time, no zone). */
  updatedDate?: string | null;
}

export interface FinnhubRequest {
  symbol: string;
  /** Also ask for company details and ratios (two more Finnhub calls). */
  details: boolean;
}

/** folio-market-feed-svc refreshes FMP profiles once a day in this zone. */
const FMP_REFRESH_TIME_ZONE = 'America/Chicago';

/**
 * Whether an FMP profile saved at `updatedDate` (server time in UTC, no zone) is from today. When it is not, FMP
 * could not update it (daily limit or failure) and Finnhub is asked instead.
 */
export function isUpdatedToday(updatedDate: unknown, now = new Date()): boolean {
  if (typeof updatedDate !== 'string') {
    return false;
  }
  const saved = new Date(/(Z|[+-]\d\d:\d\d)$/.test(updatedDate) ? updatedDate : `${updatedDate}Z`);
  const day = (date: Date): string => date.toLocaleDateString('en-CA', { timeZone: FMP_REFRESH_TIME_ZONE });
  return !Number.isNaN(saved.getTime()) && day(saved) === day(now);
}

/**
 * Fallback US prices and ratios from Finnhub through folio-market-feed-svc (port 8082, dev proxy at /api/us).
 * The service spaces its Finnhub calls a second apart, so symbols are requested one after another.
 */
@Injectable({ providedIn: 'root' })
export class FinnhubMarketDataService {
  private readonly marketDataUrl = '/api/us/finnhub/market-data';

  constructor(private readonly http: HttpClient) {}

  /** Emits each symbol's data as it arrives. Symbols without data, or whose request fails, are left out. */
  getMarketData(requests: readonly FinnhubRequest[]): Observable<FinnhubMarketData> {
    return from(requests).pipe(
      concatMap(({ symbol, details }) => this.http.get<FinnhubMarketData | null>(
        `${this.marketDataUrl}/${encodeURIComponent(symbol)}`,
        { params: new HttpParams().set('details', details) },
      ).pipe(
        catchError((error: unknown) => {
          console.error(`[Finnhub] Failed to load ${symbol}`, error);
          return of(null);
        }),
      )),
      map((data) => data ?? null),
      filter((data): data is FinnhubMarketData => data !== null),
    );
  }
}
