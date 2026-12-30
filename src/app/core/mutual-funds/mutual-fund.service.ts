import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  MfAmc,
  MfFundDetail,
  MfFundPage,
  MfFundQuery,
  MfFundRow,
  MfGroups,
  MfInstalment,
  MfInstalmentQuery,
  MfSyncStatus,
} from './mutual-fund.models';

const URL = '/api/mutual-funds';

/**
 * India's mutual fund catalog from folio-market-feed-svc (through the dev proxy or nginx). It reads the service's own
 * tables, which a background sync fills from Groww; nothing here calls Groww.
 */
@Injectable({ providedIn: 'root' })
export class MutualFundService {
  private readonly http = inject(HttpClient);

  getGroups(): Observable<MfGroups> {
    return this.http.get<MfGroups>(`${URL}/groups`);
  }

  findFunds(query: MfFundQuery): Observable<MfFundPage> {
    let params = new HttpParams();
    for (const [name, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        params = value.length ? params.set(name, value.join(',')) : params;
      } else if (value !== undefined && value !== null && value !== '') {
        params = params.set(name, String(value));
      }
    }
    return this.http.get<MfFundPage>(`${URL}/funds`, { params });
  }

  getFund(schemeCode: string): Observable<MfFundDetail> {
    return this.http.get<MfFundDetail>(`${URL}/funds/${encodeURIComponent(schemeCode)}`);
  }

  /** What a SIP bought month by month, oldest first, from past NAVs. Equal dates give a single purchase. */
  getInstalments({ schemeCode, planType, amount, startDate, endDate }: MfInstalmentQuery): Observable<MfInstalment[]> {
    const params = { planType, amount, startDate, ...(endDate ? { endDate } : {}) };
    return this.http
      .get<{ instalments: MfInstalment[] }>(`${URL}/funds/${encodeURIComponent(schemeCode)}/instalments`, { params })
      .pipe(map(({ instalments }) => instalments));
  }

  getTopFunds(limit = 10): Observable<MfFundRow[]> {
    return this.http.get<MfFundRow[]>(`${URL}/top-funds`, { params: new HttpParams().set('limit', limit) });
  }

  getAmcs(limit = 100): Observable<MfAmc[]> {
    return this.http.get<MfAmc[]>(`${URL}/amcs`, { params: new HttpParams().set('limit', limit) });
  }

  getSyncStatus(): Observable<MfSyncStatus> {
    return this.http.get<MfSyncStatus>(`${URL}/sync`);
  }
}
