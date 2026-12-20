import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { environment } from '../../../environments/environment';

export interface ApiWatchlistItem {
  id: number;
  symbol: string;
  name: string;
  isFavorite: boolean;
}

export interface ApiWatchlist {
  id: number;
  name: string;
  market: WatchlistMarket;
  currency: 'USD' | 'INR';
  userId: number;
  isFavorite: boolean;
  items: ApiWatchlistItem[];
}

export interface NewWatchlistItem {
  symbol: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class WatchlistsService {
  private readonly watchlistsUrl = `${environment.apiBaseUrl}/api/v1/watchlists`;

  constructor(private readonly http: HttpClient) {}

  /** Every watchlist of the market with all of its items (the backend does not paginate). */
  getWatchlists(market: WatchlistMarket): Observable<ApiWatchlist[]> {
    const params = new HttpParams().set('market', market);
    return this.http.get<ApiWatchlist[]>(this.watchlistsUrl, { params });
  }

  /**
   * Saves stocks into a watchlist owned by the user (watchlist_items_usa or watchlist_items_india). All or none:
   * the backend answers 400 if a symbol is already in the list, 404 if the list is not this market's or user's.
   */
  addItems(
    market: WatchlistMarket,
    watchlistId: string | number,
    items: NewWatchlistItem[],
    userId: number,
  ): Observable<ApiWatchlistItem[]> {
    const params = new HttpParams().set('userId', userId);
    return this.http.post<ApiWatchlistItem[]>(`${this.itemsUrl(market, watchlistId)}`, { items }, { params });
  }

  /** Deletes one stock from a watchlist of this market owned by the user. 404 if it is not there. */
  removeItem(market: WatchlistMarket, watchlistId: string | number, symbol: string, userId: number): Observable<void> {
    const params = new HttpParams().set('userId', userId);
    return this.http.delete<void>(`${this.itemsUrl(market, watchlistId)}/${encodeURIComponent(symbol)}`, { params });
  }

  private itemsUrl(market: WatchlistMarket, watchlistId: string | number): string {
    return `${this.watchlistsUrl}/${market === 'US' ? 'us' : 'india'}/${watchlistId}/items`;
  }

  /** Stars or un-stars a stock in all of the user's watchlists of the market. 404 when none of them has it. */
  setStockFavorite(market: WatchlistMarket, symbol: string, isFavorite: boolean, userId: number): Observable<void> {
    const params = new HttpParams().set('userId', userId);
    const marketPath = market === 'US' ? 'us' : 'india';
    return this.http.put<void>(
      `${this.watchlistsUrl}/${marketPath}/favorite-symbols/${encodeURIComponent(symbol)}`,
      { isFavorite },
      { params },
    );
  }

  /** Stars or un-stars a USA or India watchlist for the given user. */
  setFavorite(watchlistId: string | number, isFavorite: boolean, userId: number): Observable<ApiWatchlist> {
    const params = new HttpParams().set('userId', userId);
    return this.http.patch<ApiWatchlist>(`${this.watchlistsUrl}/${watchlistId}/favorite`, { isFavorite }, { params });
  }

  /**
   * Saves the order of the user's watchlists of the market, top of the dropdown first (sort_order 1, 2, ... in
   * folio-portfolio-api). Watchlists left out are listed after the named ones.
   */
  saveWatchlistOrder(market: WatchlistMarket, watchlistIds: Array<string | number>, userId: number): Observable<void> {
    const params = new HttpParams().set('userId', userId);
    const marketPath = market === 'US' ? 'us' : 'india';
    return this.http.put<void>(`${this.watchlistsUrl}/${marketPath}/order`, { watchlistIds: watchlistIds.map(Number) }, { params });
  }
}
