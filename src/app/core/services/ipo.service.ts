import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { IndiaIpoDetail, IpoListing, UsIpoDetail } from '../models/ipo.models';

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
}
