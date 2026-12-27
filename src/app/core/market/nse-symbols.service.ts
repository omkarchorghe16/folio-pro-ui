import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type NseSymbolType = 'EQUITY' | 'ETF';

/** One India-listed security from folio-market-feed-svc (everything on NSE, and companies only on BSE). */
export interface NseSymbol {
  /** NSE trading symbol, e.g. RELIANCE or NIFTYBEES. */
  symbol: string;
  name: string | null;
  type: NseSymbolType;
  /** NSE series such as EQ, BE or SM (small companies), or the BSE group; null for ETFs. */
  series: string | null;
  isin: string | null;
  /** BSE for a company that is not on NSE. */
  exchange?: 'NSE' | 'BSE';
}

/**
 * Type-ahead search over India tickers and names (folio-market-feed-svc on port 8082, reached through the dev
 * proxy at /api/india). Best matches come first. The service answers 503 until the lists are downloaded.
 */
@Injectable({ providedIn: 'root' })
export class NseSymbolsService {
  private readonly symbolsUrl = '/api/india/nse/symbols';

  constructor(private readonly http: HttpClient) {}

  /** Every India symbol (about 6,000); the watchlist marks ETF rows and links BSE-only companies with it. */
  listAll(): Observable<NseSymbol[]> {
    return this.http.get<NseSymbol[]>(this.symbolsUrl);
  }

  search(query: string, limit = 20, type?: NseSymbolType): Observable<NseSymbol[]> {
    let params = new HttpParams().set('query', query.trim()).set('limit', limit);
    if (type) {
      params = params.set('type', type);
    }
    return this.http.get<NseSymbol[]>(this.symbolsUrl, { params });
  }
}
