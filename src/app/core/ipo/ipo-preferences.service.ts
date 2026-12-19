import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { IpoMarket } from './ipo.models';
import { currentUserId } from '../auth/current-user';

interface FavoriteIposResponse {
  userId: number;
  market: string;
  ipoIds: string[];
}

interface IpoOrderResponse {
  userId: number;
  market: string;
  ipoIds: string[];
}

/** The user's favorite IPOs and own order of the IPO list, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class IpoPreferencesService {
  private readonly http = inject(HttpClient);
  /** Read per call: the user is whoever is signed in now. */
  private get url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}`;
  }

  listFavoriteIds(market: IpoMarket): Observable<string[]> {
    return this.http.get<FavoriteIposResponse>(this.favoritesUrl(market)).pipe(map((response) => response.ipoIds));
  }

  setFavorite(market: IpoMarket, ipoId: string, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.favoritesUrl(market)}/${encodeURIComponent(ipoId)}`, { isFavorite });
  }

  /** IPO ids from the top of the list down; empty for the default order. */
  getOrder(market: IpoMarket): Observable<string[]> {
    return this.http.get<IpoOrderResponse>(this.orderUrl(market)).pipe(map((response) => response.ipoIds));
  }

  /** Replaces the saved order; an empty list removes it. */
  saveOrder(market: IpoMarket, ipoIds: string[]): Observable<void> {
    return this.http.put<IpoOrderResponse>(this.orderUrl(market), { ipoIds }).pipe(map(() => undefined));
  }

  private favoritesUrl(market: IpoMarket): string {
    return `${this.url}/favorite-ipos/${market === 'India' ? 'india' : 'us'}`;
  }

  private orderUrl(market: IpoMarket): string {
    return `${this.url}/ipo-order/${market === 'India' ? 'india' : 'us'}`;
  }
}
