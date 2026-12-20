import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, switchMap, timer } from 'rxjs';
import { IndiaIpoDetail, IpoAnalyses, IpoListing, UsIpoDetail } from './ipo.models';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ANALYSIS_POLL_LIMIT, ANALYSIS_POLL_MILLISECONDS } from '../sectors/sector-research.service';

const IPO_URL = '/api/ipo';

/** IPO calendar and details from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class IpoService {
  private readonly http = inject(HttpClient);

  /** The US calendar around today, all statuses (the service picks the window). */
  listUsIpos(): Observable<IpoListing[]> {
    return this.http.get<IpoListing[]>(`${IPO_URL}/us`);
  }

  /** Finnhub's profile and quote for the symbol; null when it has neither (HTTP 204). */
  getUsDetail(symbol: string): Observable<UsIpoDetail | null> {
    return this.http.get<UsIpoDetail | null>(`${IPO_URL}/us/${encodeURIComponent(symbol)}`).pipe(map((detail) => detail ?? null));
  }

  /** India IPOs of one status: upcoming, open, closed or listed. */
  listIndiaIpos(status: string): Observable<IpoListing[]> {
    return this.http.get<IpoListing[]>(`${IPO_URL}/india`, { params: new HttpParams().set('status', status) });
  }

  getIndiaDetail(id: string): Observable<IndiaIpoDetail> {
    return this.http.get<IndiaIpoDetail>(`${IPO_URL}/india/${encodeURIComponent(id)}`);
  }

  /** The saved AI analyses of an IPO; never calls an AI provider. */
  getAnalyses(listing: Pick<IpoListing, 'market' | 'id'>): Observable<IpoAnalyses> {
    return this.http.get<IpoAnalyses>(analysisUrl(listing));
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(listing: Pick<IpoListing, 'market' | 'id'>, choice: AiProviderChoice): Observable<IpoAnalyses> {
    return this.http.post<IpoAnalyses>(analysisUrl(listing), null, { params: new HttpParams().set('provider', choice) });
  }

  /** Emits newer states until no provider is writing. */
  watchPending(state: IpoAnalyses): Observable<IpoAnalyses> {
    const listing = { market: state.market === 'US' ? ('US' as const) : ('India' as const), id: state.id };
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(switchMap(() => this.getAnalyses(listing)));
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}

function analysisUrl(listing: Pick<IpoListing, 'market' | 'id'>): string {
  return `${IPO_URL}/${listing.market === 'US' ? 'us' : 'india'}/${encodeURIComponent(listing.id)}/analysis`;
}
