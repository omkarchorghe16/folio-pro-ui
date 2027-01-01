import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { MarketResponse, watchMarket } from './market-polling';

export interface EtfCompany {
  name: string;
  /** Ticker, legal entity identifier and CUSIP issuer, as far as known: the same company has one of them in common. */
  ids: string[];
  weightPercent: number;
  /** Sector or industry as the provider writes it; missing while not known. */
  sector?: string | null;
  /** In US dollars; missing while not known. */
  marketCap?: number | null;
  /** Instead of marketCap, for companies listed only outside the US. */
  size?: 'LARGE' | 'MID' | 'SMALL' | null;
}

/** NO_COMPANIES: holds no shares, such as a silver trust. NOT_SET_UP: the service has no contact address for the SEC yet. */
export type EtfHoldingsStatus = 'READY' | 'NO_COMPANIES' | 'LOADING' | 'UNAVAILABLE' | 'NOT_SET_UP';

/** The shares one US ETF held on the day of its last public report. */
export interface EtfHoldings {
  symbol: string;
  status: EtfHoldingsStatus;
  asOf?: string | null;
  companies: EtfCompany[];
}

/** What US ETFs hold, from their reports to the SEC, read by folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class EtfHoldingsService {
  private readonly http = inject(HttpClient);

  /** One row per ETF at once, then again while some are still being read or their companies looked up. */
  watch(symbols: readonly string[]): Observable<MarketResponse<EtfHoldings>> {
    return symbols.length
      ? watchMarket<EtfHoldings>(this.http, '/api/market/us/etf-holdings', symbols, false)
      : of({ rows: [], refreshing: [] });
  }
}
