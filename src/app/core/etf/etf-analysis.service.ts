import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import { EtfAnalyses, EtfMarket, EtfSubject } from './etf.models';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

/** AI analyses of single ETFs from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class EtfAnalysisService {
  private readonly http = inject(HttpClient);

  /** The saved AI analyses of an ETF, found by its ticker; never calls an AI provider. */
  getAnalyses(subject: EtfSubject): Observable<EtfAnalyses> {
    return this.http.get<EtfAnalyses>(analysisUrl(subject.market), { params: new HttpParams().set('symbol', subject.symbol) });
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(subject: EtfSubject, choice: AiProviderChoice): Observable<EtfAnalyses> {
    return this.http.post<EtfAnalyses>(
      analysisUrl(subject.market),
      { symbol: subject.symbol, name: subject.name, types: subject.types },
      { params: new HttpParams().set('provider', choice) },
    );
  }

  /** Emits newer states until no provider is writing. */
  watchPending(subject: EtfSubject): Observable<EtfAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(subject)));
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}

function analysisUrl(market: EtfMarket): string {
  return `/api/etfs/${market === 'India' ? 'india' : 'us'}/analysis`;
}
