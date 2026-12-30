import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { currentUserId } from '../auth/current-user';
import { MfSale, MfSaleChangeRequest, MfSaleRequest } from './mutual-fund.models';

/** The mutual fund units the user sold, sale by sale, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class MutualFundSalesService {
  private readonly http = inject(HttpClient);
  /** Read per call: the user is whoever is signed in now. */
  private get url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/mutual-fund-sales`;
  }

  /** Newest first. */
  listSales(): Observable<MfSale[]> {
    return this.http.get<MfSale[]>(this.url);
  }

  createSale(request: MfSaleRequest): Observable<MfSale> {
    return this.http.post<MfSale>(this.url, request);
  }

  updateSale(id: number, request: MfSaleChangeRequest): Observable<MfSale> {
    return this.http.put<MfSale>(`${this.url}/${id}`, request);
  }

  /** Undoes the sale: its units are held again. */
  deleteSale(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
