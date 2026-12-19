import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';

/** One switch of the web app, kept in folio-accounts-api so that the admin's choice reaches every user. */
export interface Feature {
  key: string;
  label: string;
  isEnabled: boolean;
}

/** How long a loaded list is trusted before a page load asks again. */
const FRESH_MS = 30_000;

/**
 * Which pages are on. A page counts as on until the list says otherwise, so a slow or failed load never hides the app;
 * the service enforces nothing, it only hides pages.
 */
@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly http = inject(HttpClient);
  private loadedAt = 0;

  /** Null until the first answer. */
  readonly features = signal<Feature[] | null>(null);

  isEnabled(key: string): boolean {
    return this.features()?.find((feature) => feature.key === key)?.isEnabled !== false;
  }

  /** Loads the list once, or again when the last answer is older than half a minute. Never fails. */
  ensureFresh(): Observable<void> {
    return Date.now() - this.loadedAt < FRESH_MS && this.features() !== null ? of(undefined) : this.load();
  }

  load(): Observable<void> {
    return this.http.get<Feature[]>(accountsUrl('/api/v1/accounts/features')).pipe(
      tap((features) => {
        this.features.set(features);
        this.loadedAt = Date.now();
      }),
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  /** Admin only: turns a page on or off for every user. */
  setEnabled(key: string, isEnabled: boolean): Observable<Feature> {
    return this.http.put<Feature>(accountsUrl(`/api/v1/admin/features/${encodeURIComponent(key)}`), { isEnabled }).pipe(
      tap((saved) => this.features.update((list) => (list ?? []).map((feature) => feature.key === saved.key ? saved : feature))),
    );
  }

  /** Forgets the list, for example at sign out. */
  reset(): void {
    this.features.set(null);
    this.loadedAt = 0;
  }
}
