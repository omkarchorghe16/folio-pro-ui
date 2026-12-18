import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AiProviderChoice } from '../sectors/sector-research.models';
import { ScreenerFilters, ScreenerResult } from './screener.models';

const SCREENER_URL = '/api/screener';

/** AI stock screens from folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class ScreenerService {
  private readonly http = inject(HttpClient);

  /** The saved screens of these filters, one per provider; never calls an AI provider. */
  getSaved(filters: ScreenerFilters): Observable<ScreenerResult[]> {
    return this.http.post<ScreenerResult[]>(`${SCREENER_URL}/saved`, filters);
  }

  /** Uses the provider's quota and waits for the list (up to about two minutes). */
  screen(filters: ScreenerFilters, choice: AiProviderChoice): Observable<ScreenerResult> {
    return this.http.post<ScreenerResult>(SCREENER_URL, filters, { params: new HttpParams().set('provider', choice) });
  }
}
