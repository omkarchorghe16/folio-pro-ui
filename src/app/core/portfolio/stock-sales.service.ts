import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { currentUserId } from '../auth/current-user';
import { StockSale, StockSaleChangeRequest, StockSaleRequest } from './stock-sales.models';
import { WatchlistMarket } from './wealth.models';

/** Stocks and ETFs the user sold (folio-portfolio-api). The service changes the holding together with each sale. */
@Injectable({ providedIn: 'root' })
export class StockSalesService {
  private readonly http = inject(HttpClient);

  /** Newest first. */
  listSales(market: WatchlistMarket): Observable<StockSale[]> {
    return this.http.get<StockSale[]>(this.url(market));
  }

  /** Takes the shares off the holding, which is gone when all are sold. */
  createSale(market: WatchlistMarket, request: StockSaleRequest): Observable<StockSale> {
    return this.http.post<StockSale>(this.url(market), request);
  }

  updateSale(market: WatchlistMarket, id: number, request: StockSaleChangeRequest): Observable<StockSale> {
    return this.http.put<StockSale>(`${this.url(market)}/${id}`, request);
  }

  /** Puts the shares back into the holding. */
  deleteSale(market: WatchlistMarket, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url(market)}/${id}`);
  }

  private url(market: WatchlistMarket): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/stock-sales/${market}`;
  }
}
