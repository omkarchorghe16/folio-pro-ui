import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import { CryptoAnalyses, CryptoSubject } from './crypto.models';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

const ANALYSIS_URL = '/api/crypto/analysis';

/** AI analyses of coins and groups of coins from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class CryptoAnalysisService {
  private readonly http = inject(HttpClient);

  /** The saved AI analyses of a coin (found by its ticker) or a group (found by its name); never calls an AI provider. */
  getAnalyses(subject: CryptoSubject): Observable<CryptoAnalyses> {
    let params = new HttpParams().set('kind', subject.kind).set('name', subject.name);
    if (subject.symbol) {
      params = params.set('symbol', subject.symbol);
    }
    return this.http.get<CryptoAnalyses>(ANALYSIS_URL, { params });
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(subject: CryptoSubject, choice: AiProviderChoice): Observable<CryptoAnalyses> {
    return this.http.post<CryptoAnalyses>(
      ANALYSIS_URL,
      { kind: subject.kind, name: subject.name, symbol: subject.symbol, symbols: subject.symbols },
      { params: new HttpParams().set('provider', choice) },
    );
  }

  /** Emits newer states until no provider is writing. */
  watchPending(subject: CryptoSubject): Observable<CryptoAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(subject)));
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}
