import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';
import { AuthService } from '../auth/auth.service';

/** What the person chose on the Settings page, as folio-accounts-api keeps it for the account. */
export interface Preferences {
  /** A page key such as `sectors`; null means the app's own start page. */
  startPage: string | null;
  defaultMarket: 'US' | 'INDIA';
  hideAmounts: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = { startPage: null, defaultMarket: 'US', hideAmounts: false };

/** The route of each page key of `feature_flags` (folio-accounts-api); a page the web app does not know is not offered. */
export const PAGE_ROUTES: Record<string, string> = {
  dashboard: '/dashboard',
  portfolio: '/portfolio',
  sectors: '/sectors',
  stocks: '/stocks',
  ipo: '/ipo',
  etfs: '/etfs',
  crypto: '/crypto',
  'mutual-funds': '/mutual-funds',
  'watchlist-us': '/watchlists/us',
  'watchlist-india': '/watchlists/india',
};

/** The market in the spelling of a page: the pages of the IPO and ETF lists write India, the research pages INDIA. */
export function marketOf(preferences: Preferences, spelling: 'India'): 'US' | 'India';
export function marketOf(preferences: Preferences, spelling: 'INDIA'): 'US' | 'INDIA';
export function marketOf(preferences: Preferences, spelling: 'India' | 'INDIA'): string {
  return preferences.defaultMarket === 'US' ? 'US' : spelling;
}

/**
 * The signed-in person's Settings choices. Until the first answer, and when a load fails, the defaults apply, so a slow or
 * failed load never blocks a page. Forgotten at sign out.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly http = inject(HttpClient);
  private loaded = false;

  readonly preferences = signal<Preferences>(DEFAULT_PREFERENCES);

  constructor() {
    const auth = inject(AuthService);
    effect(() => {
      if (!auth.isSignedIn()) {
        this.loaded = false;
        this.preferences.set(DEFAULT_PREFERENCES);
      }
    });
  }

  /** Loads once per sign-in. Never fails. */
  ensureLoaded(): Observable<void> {
    return this.loaded ? of(undefined) : this.load().pipe(map(() => undefined));
  }

  load(): Observable<Preferences> {
    return this.http.get<Partial<Preferences> | null>(accountsUrl('/api/v1/accounts/me/preferences')).pipe(
      map((answer): Preferences => ({ ...DEFAULT_PREFERENCES, ...(answer && !Array.isArray(answer) ? answer : {}), startPage: answer?.startPage ?? null })),
      tap((preferences) => {
        this.preferences.set(preferences);
        this.loaded = true;
      }),
      catchError(() => of(this.preferences())),
    );
  }

  save(preferences: Preferences): Observable<Preferences> {
    return this.http.put<Preferences>(accountsUrl('/api/v1/accounts/me/preferences'), preferences).pipe(
      map((saved): Preferences => ({ ...saved, startPage: saved.startPage ?? null })),
      tap((saved) => {
        this.preferences.set(saved);
        this.loaded = true;
      }),
    );
  }

  /** Where to go after sign in: the chosen start page, else the admin's page for an admin and the dashboard for anyone else. */
  startRoute(isAdmin: boolean): string {
    const chosen = this.preferences().startPage;
    return (chosen && PAGE_ROUTES[chosen]) || (isAdmin ? '/admin' : '/dashboard');
  }
}
