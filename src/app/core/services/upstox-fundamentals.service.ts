import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';

/** Row returned by folio-market-feed-svc (upstox_stock_fundamentals). Percentages are numbers without %. */
export interface UpstoxFundamentals {
  symbol: string;
  isin?: string | null;
  sector?: string | null;
  companyProfile?: string | null;
  peRatio?: number | null;
  priceToBook?: number | null;
  roe?: number | null;
  roa?: number | null;
  roce?: number | null;
  /** When folio-market-feed-svc saved it (server local time, no zone). */
  updatedDate?: string | null;
}

/**
 * India company profile and key ratios from Upstox through folio-market-feed-svc (port 8082, dev proxy at
 * /api/india). Used on the India page when the Tapetide profile is missing or old. The service answers 204 for ETFs
 * and when it has nothing; that is returned here as null.
 */
@Injectable({ providedIn: 'root' })
export class UpstoxFundamentalsService {
  private readonly fundamentalsUrl = '/api/india/upstox/fundamentals';

  constructor(private readonly http: HttpClient) {}

  getFundamentals(symbol: string): Observable<UpstoxFundamentals | null> {
    return this.http.get<UpstoxFundamentals | null>(
      `${this.fundamentalsUrl}/${encodeURIComponent(symbol)}`,
    ).pipe(map((response) => response ?? null));
  }
}
