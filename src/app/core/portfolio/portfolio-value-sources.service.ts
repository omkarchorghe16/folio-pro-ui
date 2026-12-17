import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WatchlistMarket } from './wealth.models';

interface ValueSourcesResponse {
  manualAssetTypes: string[];
}

/**
 * Which asset types show the typed amount instead of the value of the holdings, saved per user and country in
 * folio-portfolio-api. Both calls emit that list.
 */
@Injectable({ providedIn: 'root' })
export class PortfolioValueSourcesService {
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/users`;

  constructor(private readonly http: HttpClient) {}

  getManualAssetTypes(userId: number, market: WatchlistMarket): Observable<string[]> {
    return this.http.get<ValueSourcesResponse>(this.url(userId, market))
      .pipe(map((response) => response.manualAssetTypes ?? []));
  }

  setManual(userId: number, market: WatchlistMarket, assetType: string, manual: boolean): Observable<string[]> {
    return this.http.put<ValueSourcesResponse>(`${this.url(userId, market)}/${assetType}`, { manual })
      .pipe(map((response) => response.manualAssetTypes ?? []));
  }

  private url(userId: number, market: WatchlistMarket): string {
    return `${this.baseUrl}/${userId}/portfolio-value-sources/${market}`;
  }
}
