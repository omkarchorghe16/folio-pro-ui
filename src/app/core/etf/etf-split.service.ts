import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { WatchlistMarket } from '../portfolio/wealth.models';

/** How one ETF is spread, estimated by AI; the percents of each list add up to 100. */
export interface EtfSplitEstimate {
  symbol: string;
  /** ANALYSIS: worked out from the saved AI analysis of the ETF, without a new request. */
  source: 'SPLIT' | 'ANALYSIS';
  generatedAt: string;
  sizes: { name: 'LARGE' | 'MID' | 'SMALL'; percent: number }[];
  sectors: { name: string; percent: number }[];
}

/** Size and sector of ETFs that no public report covers, from folio-market-feed-svc. Saved there for every user. */
@Injectable({ providedIn: 'root' })
export class EtfSplitService {
  private readonly http = inject(HttpClient);

  /** Never calls an AI provider. ETFs without an estimate are left out. */
  getSaved(market: WatchlistMarket, symbols: readonly string[]): Observable<EtfSplitEstimate[]> {
    return symbols.length
      ? this.http
          .get<{ rows: EtfSplitEstimate[] }>(splitsUrl(market), { params: new HttpParams().set('symbols', symbols.join(',')) })
          .pipe(map(({ rows }) => rows))
      : of([]);
  }

  /** Uses AI quota: one request for all of them. An ETF the AI does not know is left out. */
  estimate(market: WatchlistMarket, etfs: readonly { symbol: string; name: string }[]): Observable<EtfSplitEstimate[]> {
    return this.http
      .post<{ rows: EtfSplitEstimate[] }>(`${splitsUrl(market)}/analysis`, {
        etfs: etfs.slice(0, MAX_ETFS).map(({ symbol, name }) => ({ symbol, name: name.replace(NOT_IN_NAMES, ' ').slice(0, 150) })),
      })
      .pipe(map(({ rows }) => rows));
  }
}

/** The most that one request takes. */
const MAX_ETFS = 20;
/** The service takes letters, digits and the punctuation of fund names. */
const NOT_IN_NAMES = /[^\p{L}\p{N} /&()+.,'%:-]/gu;

function splitsUrl(market: WatchlistMarket): string {
  return `/api/etfs/${market === 'India' ? 'india' : 'us'}/splits`;
}
