import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ResearchMarket } from './sector-research.models';
import { currentUserId } from '../auth/current-user';

interface SectorOrderResponse {
  userId: number;
  market: string;
  sectorIds: number[];
}

/** The user's own order of the sector list, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class SectorOrderService {
  private readonly http = inject(HttpClient);
  /** Read per call: the user is whoever is signed in now. */
  private get url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/sector-order`;
  }

  /** Sector ids from the top of the list down; empty for A to Z. */
  getSectorOrder(market: ResearchMarket): Observable<number[]> {
    return this.http.get<SectorOrderResponse>(this.marketUrl(market)).pipe(map((response) => response.sectorIds));
  }

  /** Replaces the saved order; an empty list removes it. */
  saveSectorOrder(market: ResearchMarket, sectorIds: number[]): Observable<void> {
    return this.http.put<SectorOrderResponse>(this.marketUrl(market), { sectorIds }).pipe(map(() => undefined));
  }

  private marketUrl(market: ResearchMarket): string {
    return `${this.url}/${market === 'INDIA' ? 'india' : 'us'}`;
  }
}
