import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { StockAnalyses, StockSubject } from './stock-analysis.models';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

/** AI analyses of single stocks (watchlist AI button) from folio-market-feed-svc, saved in stock_ai_analyses. */
@Injectable({ providedIn: 'root' })
export class StockAnalysisService {
  private readonly http = inject(HttpClient);

  /** The saved AI analyses of a stock, found by its ticker; never calls an AI provider. */
  getAnalyses(subject: StockSubject): Observable<StockAnalyses> {
    return this.http.get<StockAnalyses>(analysisUrl(subject.market), { params: new HttpParams().set('symbol', subject.symbol) });
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(subject: StockSubject, choice: AiProviderChoice): Observable<StockAnalyses> {
    return this.http.post<StockAnalyses>(
      analysisUrl(subject.market),
      {
        symbol: subject.symbol,
        name: subject.name,
        sector: subject.sector,
        industry: subject.industry,
        watchlists: subject.watchlists,
      },
      { params: new HttpParams().set('provider', choice) },
    );
  }

  /** Emits newer states until no provider is writing. */
  watchPending(subject: StockSubject): Observable<StockAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(subject)));
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}

function analysisUrl(market: WatchlistMarket): string {
  return `/api/stocks/${market === 'India' ? 'india' : 'us'}/analysis`;
}
