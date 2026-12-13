import { Injectable } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { HoldingPrice } from './stock-holdings.models';
import { WatchlistMarket } from './wealth.models';
import { IndiaMarketService } from '../market/india-market.service';
import { MarketValue } from '../market/market-polling';
import { UsMarketService } from '../market/us-market.service';

const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
};
const NSE_OPEN_MINUTE = 9 * 60 + 15;
const NSE_CLOSE_MINUTE = 15 * 60 + 30;

/** The fields of a combined market row that a holding needs. */
interface PricedRow {
  symbol: string;
  price?: MarketValue<number>;
  changePercentage?: MarketValue<number>;
}

/** Prices of held stocks from the combined market data of folio-market-feed-svc, as on the watchlist pages. */
@Injectable({ providedIn: 'root' })
export class HoldingPricesService {
  constructor(
    private readonly usMarketService: UsMarketService,
    private readonly indiaMarketService: IndiaMarketService,
  ) {}

  /** Emits the saved prices, then again while they are being refreshed. Symbols without a price are left out. */
  getPrices(market: WatchlistMarket, symbols: readonly string[]): Observable<HoldingPrice[]> {
    if (!symbols.length) {
      return of([]);
    }
    return market === 'India'
      ? this.indiaMarketService.watchMarketData(symbols)
        .pipe(map(({ rows }) => rows.flatMap((row) => toPrice(row, formatIndia))))
      : this.usMarketService.watchMarketData(symbols)
        .pipe(map(({ rows }) => rows.flatMap((row) => toPrice(row, formatLocal))));
  }

  /** Normal NSE hours, Monday to Friday 9:15–15:30 IST; exchange holidays are not known here. */
  isNseOpen(now = new Date()): boolean {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((entry) => entry.type === type)?.value ?? '';
    const minute = Number(part('hour')) * 60 + Number(part('minute'));
    return !['Sat', 'Sun'].includes(part('weekday')) && minute >= NSE_OPEN_MINUTE && minute <= NSE_CLOSE_MINUTE;
  }
}

/** A symbol without a price is left out, so its row keeps showing "—". */
function toPrice(row: PricedRow, formatTime: (value: unknown) => string | null): HoldingPrice[] {
  if (!row.price) {
    return [];
  }
  return [{
    symbol: row.symbol.trim().toUpperCase(),
    price: toNumber(row.price.value),
    dayChangePercent: toNumber(row.changePercentage?.value),
    asOf: formatTime(row.price.asOf),
  }];
}

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A saved time, shown in India time. */
function formatIndia(value: unknown): string | null {
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time)
    ? `${new Intl.DateTimeFormat('en-GB', { ...DATE_TIME_FORMAT, timeZone: 'Asia/Kolkata' }).format(time)} IST`
    : null;
}

/** A saved time, shown in the browser's time zone. */
function formatLocal(value: unknown): string | null {
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time) ? new Intl.DateTimeFormat('en-GB', DATE_TIME_FORMAT).format(time) : null;
}
