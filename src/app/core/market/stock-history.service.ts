import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { MarketResponse, watchMarket } from './market-polling';

/** Stands for the main index of the market: the S&P 500 or the Nifty 50. */
export const INDEX_SYMBOL = 'INDEX';

/** The closing price of a week; date is the ISO day on which the week starts, or today for the running week. */
export interface WeekClose {
  date: string;
  close: number;
}

export interface StockHistory {
  symbol: string;
  /** Two years, oldest first, corrected for splits and without dividends. Empty when not known. */
  closes: WeekClose[];
}

/** Weekly prices of stocks, ETFs and the main index, from folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class StockHistoryService {
  private readonly http = inject(HttpClient);

  /** The saved prices at once, then again while some are still being read. */
  watch(market: WatchlistMarket, symbols: readonly string[]): Observable<MarketResponse<StockHistory>> {
    return watchMarket<StockHistory>(this.http, `/api/market/${market.toLowerCase()}/history`, symbols, false);
  }
}
