import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import { MfAnalyses, MfSubjectKind } from './mutual-fund.models';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

const ANALYSIS_URL = '/api/mutual-funds/analysis';

/** AI analyses of mutual fund categories and funds from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class MutualFundAnalysisService {
  private readonly http = inject(HttpClient);

  /** The saved analyses of a category (by its key) or a fund (by its scheme code); never calls an AI provider. */
  getAnalyses(kind: MfSubjectKind, key: string): Observable<MfAnalyses> {
    return this.http.get<MfAnalyses>(ANALYSIS_URL, { params: new HttpParams().set('kind', kind).set('key', key) });
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(kind: MfSubjectKind, key: string, choice: AiProviderChoice): Observable<MfAnalyses> {
    return this.http.post<MfAnalyses>(ANALYSIS_URL, null, {
      params: new HttpParams().set('kind', kind).set('key', key).set('provider', choice),
    });
  }

  /** Emits newer states until no provider is writing. */
  watchPending(kind: MfSubjectKind, key: string): Observable<MfAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(kind, key)));
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}
