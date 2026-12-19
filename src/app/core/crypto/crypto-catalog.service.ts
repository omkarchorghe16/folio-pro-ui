import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CryptoCatalog, CryptoCoin, CryptoGroup, NewCryptoCoin, NewCryptoGroup } from './crypto.models';
import { currentUserId } from '../auth/current-user';

/** The Crypto page's groups, coins, order and favorites, saved per user by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class CryptoCatalogService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiBaseUrl}/api/v1/crypto-catalog`;

  getCatalog(): Observable<CryptoCatalog> {
    return this.http.get<CryptoCatalog>(this.url, { params: this.user() });
  }

  addGroup(group: NewCryptoGroup): Observable<CryptoGroup> {
    return this.http.post<CryptoGroup>(`${this.url}/categories`, group, { params: this.user() });
  }

  addCoin(coin: NewCryptoCoin): Observable<CryptoCoin> {
    return this.http.post<CryptoCoin>(`${this.url}/coins`, coin, { params: this.user() });
  }

  /** Every group, from the top down. */
  saveGroupOrder(categoryIds: number[]): Observable<void> {
    return this.http.put<void>(`${this.url}/category-order`, { categoryIds }, { params: this.user() });
  }

  /** Every coin in the group, from the top down. */
  saveCoinOrder(categoryId: number, coinIds: number[]): Observable<void> {
    return this.http.put<void>(`${this.url}/categories/${categoryId}/coin-order`, { coinIds }, { params: this.user() });
  }

  setCoinFavorite(coinId: number, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.url}/coin-favorites/${coinId}`, { isFavorite }, { params: this.user() });
  }

  setGroupFavorite(groupId: number, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.url}/category-favorites/${groupId}`, { isFavorite }, { params: this.user() });
  }

  private user(): { userId: number } {
    return { userId: currentUserId() };
  }
}
