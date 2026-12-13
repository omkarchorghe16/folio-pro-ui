import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import { EtfMarket, EtfTypeAnalyses } from './etf.models';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

/** AI analyses of ETF types from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class EtfTypeAnalysisService {
  private readonly http = inject(HttpClient);

  /** The saved AI analyses of an ETF type, found by its name; never calls an AI provider. */
  getAnalyses(market: EtfMarket, name: string): Observable<EtfTypeAnalyses> {
    return this.http.get<EtfTypeAnalyses>(analysisUrl(market), { params: new HttpParams().set('name', name) });
  }

  /**
   * Uses the provider's quota. The tickers are the ETFs kept in the type, which the prompt shows. The answer arrives
   * while the analysis is still being written.
   */
  requestAnalysis(market: EtfMarket, name: string, symbols: string[], choice: AiProviderChoice): Observable<EtfTypeAnalyses> {
    return this.http.post<EtfTypeAnalyses>(analysisUrl(market), { name, symbols },
      { params: new HttpParams().set('provider', choice) });
  }

  /** Emits newer states until no provider is writing. */
  watchPending(market: EtfMarket, name: string): Observable<EtfTypeAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(market, name)));
    return check$.pipe(expand((next, index) => next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY));
  }
}

function analysisUrl(market: EtfMarket): string {
  return `/api/etf-types/${market === 'India' ? 'india' : 'us'}/analysis`;
}
