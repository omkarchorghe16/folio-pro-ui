import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MfPreferences } from '../models/mutual-fund.models';

/** The user's favorite mutual funds and categories, and own order of them, saved by folio-portfolio-api (8081). */
@Injectable({ providedIn: 'root' })
export class MutualFundPreferencesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiBaseUrl}/api/v1/users/${environment.currentUserId}`;

  getPreferences(): Observable<MfPreferences> {
    return this.http.get<MfPreferences>(`${this.url}/mutual-fund-preferences`);
  }

  setFundFavorite(schemeCode: string, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.url}/favorite-mutual-funds/${encodeURIComponent(schemeCode)}`, { isFavorite });
  }

  setCategoryFavorite(categoryKey: string, isFavorite: boolean): Observable<void> {
    return this.http.put<void>(`${this.url}/favorite-mutual-fund-categories/${encodeURIComponent(categoryKey)}`,
      { isFavorite });
  }

  /** Category keys from the top down; an empty list removes the saved order. */
  saveCategoryOrder(categoryKeys: string[]): Observable<void> {
    return this.http.put<MfPreferences>(`${this.url}/mutual-fund-order/categories`, { categoryKeys })
      .pipe(map(() => undefined));
  }

  /** Scheme codes of one category from the top down; an empty list removes the saved order. */
  saveFundOrder(categoryKey: string, schemeCodes: string[]): Observable<void> {
    return this.http.put<MfPreferences>(
      `${this.url}/mutual-fund-order/categories/${encodeURIComponent(categoryKey)}`, { schemeCodes })
      .pipe(map(() => undefined));
  }
}
