import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { MarketResponse, watchMarket } from './market-polling';

/** EX_DIVIDEND: who buys on or after this day does not get the payment. MEETING: the board meets on something else. */
export type StockDateKind = 'RESULTS' | 'EX_DIVIDEND' | 'BONUS' | 'SPLIT' | 'MEETING' | 'OTHER';

export interface StockDate {
  kind: StockDateKind;
  /** ISO day. */
  date: string;
  /** What the exchange announced. */
  detail?: string | null;
  /** Worked out from earlier payments, not announced. */
  isExpected: boolean;
}

export interface StockDates {
  symbol: string;
  /** False when the dates could not be read yet, so an empty list does not mean that there are none. */
  isKnown: boolean;
  dates: StockDate[];
}

/** Coming results, dividends and other dates of stocks (the next 120 days), from folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class StockDatesService {
  private readonly http = inject(HttpClient);

  /** The saved dates at once, then again while some are still being read. */
  watch(market: WatchlistMarket, symbols: readonly string[]): Observable<MarketResponse<StockDates>> {
    return symbols.length
      ? watchMarket<StockDates>(this.http, `/api/market/${market.toLowerCase()}/dates`, symbols, false)
      : of({ rows: [], refreshing: [] });
  }
}
