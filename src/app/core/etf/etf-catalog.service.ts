import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Etf, EtfCatalog, EtfGroup, EtfGroupKind, EtfImportResult, EtfMarket, NewEtf, NewEtfGroup } from './etf.models';
import { currentUserId } from '../auth/current-user';

/** The ETF page's groups, ETFs, order, favorites and CSV, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class EtfCatalogService {
  private readonly http = inject(HttpClient);

  getCatalog(market: EtfMarket): Observable<EtfCatalog> {
    return this.http.get<EtfCatalog>(this.url(market), { params: { userId: currentUserId() } });
  }

  addGroup(market: EtfMarket, group: NewEtfGroup): Observable<EtfGroup> {
    return this.http.post<EtfGroup>(`${this.url(market)}/categories`, group);
  }

  addEtf(market: EtfMarket, etf: NewEtf): Observable<Etf> {
    return this.http.post<Etf>(`${this.url(market)}/etfs`, etf, { params: { userId: currentUserId() } });
  }

  /** Every group of the kind, from the top down. */
  saveGroupOrder(market: EtfMarket, kind: EtfGroupKind, categoryIds: number[]): Observable<void> {
    return this.http.put<void>(`${this.url(market)}/category-order`, { kind, categoryIds });
  }

  /** Every ETF in the group, from the top down. */
  saveEtfOrder(market: EtfMarket, categoryId: number, etfIds: number[]): Observable<void> {
    return this.http.put<void>(`${this.url(market)}/categories/${categoryId}/etf-order`, { etfIds });
  }

  setFavorite(market: EtfMarket, etfId: number, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.url(market)}/favorites/${etfId}`, { isFavorite }, { params: { userId: currentUserId() } });
  }

  /** Marks or unmarks an ETF type as the user's favorite. */
  setGroupFavorite(market: EtfMarket, groupId: number, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(
      `${this.url(market)}/category-favorites/${groupId}`,
      { isFavorite },
      { params: { userId: currentUserId() } },
    );
  }

  exportCsv(market: EtfMarket): Observable<Blob> {
    return this.http.get(`${this.url(market)}/export`, { responseType: 'blob' });
  }

  importCsv(market: EtfMarket, file: File): Observable<EtfImportResult> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<EtfImportResult>(`${this.url(market)}/import`, body);
  }

  /** The file name the export is saved as. */
  exportFileName(market: EtfMarket): string {
    return `${market === 'India' ? 'india' : 'us'}-etfs.csv`;
  }

  private url(market: EtfMarket): string {
    return `${environment.apiBaseUrl}/api/v1/etf-catalog/${market === 'India' ? 'india' : 'us'}`;
  }
}
