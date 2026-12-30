import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { currentUserId } from '../auth/current-user';
import { MfPurchase, MfPurchaseChangeRequest, MfPurchaseRequest } from './mutual-fund.models';

/** What the user put into mutual funds, purchase by purchase, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class MutualFundPurchasesService {
  private readonly http = inject(HttpClient);
  /** Read per call: the user is whoever is signed in now. */
  private get url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/mutual-fund-purchases`;
  }

  /** Newest first. */
  listPurchases(): Observable<MfPurchase[]> {
    return this.http.get<MfPurchase[]>(this.url);
  }

  createPurchase(request: MfPurchaseRequest): Observable<MfPurchase> {
    return this.http.post<MfPurchase>(this.url, request);
  }

  updatePurchase(id: number, request: MfPurchaseChangeRequest): Observable<MfPurchase> {
    return this.http.put<MfPurchase>(`${this.url}/${id}`, request);
  }

  deletePurchase(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
