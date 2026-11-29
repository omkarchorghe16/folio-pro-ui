import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CompanyFacts, MarketResponse, MarketValue, watchMarket } from './market-polling';

/** The merged data of one US symbol. A value no provider has is left out. */
export interface UsMarketRow {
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
  peRatio?: MarketValue<number>;
  eps?: MarketValue<number>;
  beta?: MarketValue<number>;
  week52High?: MarketValue<number>;
  week52Low?: MarketValue<number>;
  companyName?: MarketValue<string>;
  sector?: MarketValue<string>;
  industry?: MarketValue<string>;
  exchange?: MarketValue<string>;
  country?: MarketValue<string>;
  website?: MarketValue<string>;
  description?: MarketValue<string>;
  etf?: MarketValue<boolean>;
  company?: MarketValue<CompanyFacts>;
}

/**
 * Combined US market data from folio-market-feed-svc (port 8082, dev proxy at /api/market). The service chooses
 * between providers; this app does not merge values itself.
 */
@Injectable({ providedIn: 'root' })
export class UsMarketService {
  constructor(private readonly http: HttpClient) {}

  /** Saved data at once, then updates while the service refreshes. `details` also asks for ratios and profiles. */
  watchMarketData(symbols: readonly string[], details = false): Observable<MarketResponse<UsMarketRow>> {
    return watchMarket<UsMarketRow>(this.http, '/api/market/us', symbols, details);
  }
}
