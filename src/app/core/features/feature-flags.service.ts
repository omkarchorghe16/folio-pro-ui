import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';

/** One page of the web app as the signed-in person's role sees it; the admin's choice is kept in folio-accounts-api. */
export interface Feature {
  key: string;
  label: string;
  isEnabled: boolean;
}

/** The roles an admin gives page access to, in the order of the matrix columns. */
export const ACCESS_ROLES = ['ADMIN', 'USER'] as const;
export type AccessRole = (typeof ACCESS_ROLES)[number];

/** One page with whether each role may open it (admin matrix). */
export interface FeatureAccess {
  key: string;
  label: string;
  access: Record<AccessRole, boolean>;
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

  /** Admin only: every page with the access of every role. */
  loadAccess(): Observable<FeatureAccess[]> {
    return this.http.get<FeatureAccess[]>(accountsUrl('/api/v1/admin/features'));
  }

  /** Admin only: lets a role open a page or not, for everyone of that role. Answers the whole matrix. */
  setAccess(key: string, role: AccessRole, isEnabled: boolean): Observable<FeatureAccess[]> {
    return this.http.put<FeatureAccess[]>(
      accountsUrl(`/api/v1/admin/features/${encodeURIComponent(key)}/roles/${role}`), { isEnabled });
  }

  /** Forgets the list, for example at sign out. */
  reset(): void {
    this.features.set(null);
    this.loadedAt = 0;
  }
}
