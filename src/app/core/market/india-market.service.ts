import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CompanyFacts, MarketResponse, MarketValue, watchMarket } from './market-polling';

/** The merged data of one NSE symbol, in rupees. A value no provider has is left out. */
export interface IndiaMarketRow {
  symbol: string;
  price?: MarketValue<number>;
  change?: MarketValue<number>;
  changePercentage?: MarketValue<number>;
  open?: MarketValue<number>;
  dayHigh?: MarketValue<number>;
  dayLow?: MarketValue<number>;
  previousClose?: MarketValue<number>;
  volume?: MarketValue<number>;
  marketCap?: MarketValue<number>;
  week52High?: MarketValue<number>;
  week52Low?: MarketValue<number>;
  peRatio?: MarketValue<number>;
  priceToBook?: MarketValue<number>;
  roe?: MarketValue<number>;
  roa?: MarketValue<number>;
  roce?: MarketValue<number>;
  companyName?: MarketValue<string>;
  sector?: MarketValue<string>;
  industry?: MarketValue<string>;
  description?: MarketValue<string>;
  assetType?: MarketValue<string>;
  company?: MarketValue<CompanyFacts>;
}

/**
 * Combined India (NSE) market data from folio-market-feed-svc (port 8082, dev proxy at /api/market). The service
 * chooses between Upstox, Tapetide and NSE's daily files; this app does not merge values itself.
 */
@Injectable({ providedIn: 'root' })
export class IndiaMarketService {
  constructor(private readonly http: HttpClient) {}

  /** Saved data at once, then updates while the service refreshes. `details` also asks for profiles and ratios. */
  watchMarketData(symbols: readonly string[], details = false): Observable<MarketResponse<IndiaMarketRow>> {
    return watchMarket<IndiaMarketRow>(this.http, '/api/market/india', symbols, details);
  }
}
