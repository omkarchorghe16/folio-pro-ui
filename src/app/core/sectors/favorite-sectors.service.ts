import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ResearchMarket } from './sector-research.models';
import { currentUserId } from '../auth/current-user';

interface FavoriteSectorsResponse {
  userId: number;
  market: string;
  sectorIds: number[];
}

/** The user's favorite research sectors, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class FavoriteSectorsService {
  private readonly http = inject(HttpClient);
  /** Read per call: the user is whoever is signed in now. */
  private get url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/favorite-sectors`;
  }

  listFavoriteSectorIds(market: ResearchMarket): Observable<number[]> {
    return this.http.get<FavoriteSectorsResponse>(this.marketUrl(market)).pipe(map((response) => response.sectorIds));
  }

  setSectorFavorite(market: ResearchMarket, sectorId: number, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.marketUrl(market)}/${sectorId}`, { isFavorite });
  }

  private marketUrl(market: ResearchMarket): string {
    return `${this.url}/${market === 'INDIA' ? 'india' : 'us'}`;
  }
}
