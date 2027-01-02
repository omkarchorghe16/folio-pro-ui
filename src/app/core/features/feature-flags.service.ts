import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { waitAtMost } from '../http/wait-at-most';
import { accountsUrl } from '../auth/accounts-url';

/** One page of the web app as the signed-in person's role sees it; the admin's choice is kept in folio-accounts-api. */
export interface Feature {
  key: string;
  label: string;
  isEnabled: boolean;
  /** False hides the US part of the page; missing counts as on. */
  usEnabled?: boolean;
  /** False hides the India part of the page; missing counts as on. */
  indiaEnabled?: boolean;
  /** The markets the page has; empty or missing for a page with none. */
  markets?: FeatureMarket[];
}

/** A market a page can show, as the accounts service spells it. */
export type FeatureMarket = 'US' | 'INDIA';

/** The roles an admin gives page access to, in the order of the matrix columns. */
export const ACCESS_ROLES = ['ADMIN', 'USER'] as const;
export type AccessRole = (typeof ACCESS_ROLES)[number];

/** The apps with page switches of their own, as the accounts service spells them. */
export const APP_PLATFORMS = ['WEB', 'IOS', 'ANDROID'] as const;
export type AppPlatform = (typeof APP_PLATFORMS)[number];

/** One page with whether each role may open it (admin matrix). */
export interface FeatureAccess {
  key: string;
  label: string;
  access: Record<AccessRole, boolean>;
  /** The markets the page has; none for a page that shows no US or India data. */
  markets?: FeatureMarket[];
  /** For each market of the page, whether each role may use it. */
  marketAccess?: Partial<Record<FeatureMarket, Record<AccessRole, boolean>>>;
}

/** One page and role with the switches the admin changed; a missing switch is left as it is. */
export interface AccessChange {
  key: string;
  role: AccessRole;
  isEnabled?: boolean;
  usEnabled?: boolean;
  indiaEnabled?: boolean;
}

/** True for the switch of a website icon (Admin > Page and website access), which is in the same list as the pages but is not one. */
export function isLinkSwitch({ key }: { key: string }): boolean {
  return key.startsWith('link-');
}

/** How long a loaded list is trusted before a page load asks again. */
const FRESH_MS = 30_000;
/** How long the first page waits for the list; without it every page counts as on. */
const FIRST_WAIT_MS = 4_000;

/**
 * Which pages are on. A page counts as on until the list says otherwise, so a slow or failed load never hides the app;
 * the service enforces nothing, it only hides pages.
 */
@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly http = inject(HttpClient);
  private loadedAt = 0;
  private wasAsked = false;

  /** Null until the first answer. */
  readonly features = signal<Feature[] | null>(null);

  /** True unless the page is off, or every market it has is off (a page with nothing to show is closed). */
  isEnabled(key: string): boolean {
    const feature = this.features()?.find((candidate) => candidate.key === key);
    if (!feature) {
      return true;
    }
    return feature.isEnabled !== false && (!feature.markets?.length || feature.markets.some((market) => this.marketOn(feature, market)));
  }

  /** True only when the list says so: for an extra that must stay hidden until it is known to be allowed. */
  isGranted(key: string): boolean {
    return this.features()?.find((candidate) => candidate.key === key)?.isEnabled === true;
  }

  /** True unless the page or this market of the page is off for the signed-in person's role. */
  isMarketEnabled(key: string, market: FeatureMarket): boolean {
    const feature = this.features()?.find((candidate) => candidate.key === key);
    return !feature || (feature.isEnabled !== false && this.marketOn(feature, market));
  }

  /** The markets of the page that are on, in the order US, INDIA. */
  enabledMarkets(key: string): FeatureMarket[] {
    return (['US', 'INDIA'] as const).filter((market) => this.isMarketEnabled(key, market));
  }

  /** Like {@link isMarketEnabled} for a market as a page spells it (US, INDIA or India). */
  allowsMarket(key: string, market: string): boolean {
    return this.isMarketEnabled(key, market.toUpperCase() as FeatureMarket);
  }

  /** The preferred market when the role may use it on the page, else the first it may use, else the preferred one. */
  pickMarket<M extends string>(key: string, preferred: M, all: readonly M[]): M {
    const allowed = all.filter((market) => this.allowsMarket(key, market));
    return allowed.includes(preferred) ? preferred : (allowed[0] ?? preferred);
  }

  private marketOn(feature: Feature, market: FeatureMarket): boolean {
    return (market === 'US' ? feature.usEnabled : feature.indiaEnabled) !== false;
  }

  /**
   * Waits for the list the first time only. Later an answer older than half a minute is renewed in the background, so a
   * click in the menu never waits for it; the menu follows as soon as the new list is there. Never fails.
   */
  ensureFresh(): Observable<void> {
    if (!this.wasAsked) {
      this.wasAsked = true;
      return waitAtMost(this.load(), FIRST_WAIT_MS);
    }
    if (this.features() === null || Date.now() - this.loadedAt >= FRESH_MS) {
      this.load().subscribe();
    }
    return of(undefined);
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

  /** Admin only: every page of one app with the access of every role. */
  loadAccess(platform: AppPlatform): Observable<FeatureAccess[]> {
    return this.http.get<FeatureAccess[]>(accountsUrl('/api/v1/admin/features'), { params: { platform } });
  }

  /**
   * Admin only: saves several switches of one app at once (the Submit button of the access page). Each change names a page and a role and
   * only the switches that changed; every other switch keeps its value, and all changes are saved together or none are.
   * Answers the whole matrix of that app.
   */
  saveAccess(platform: AppPlatform, changes: AccessChange[]): Observable<FeatureAccess[]> {
    return this.http.put<FeatureAccess[]>(accountsUrl('/api/v1/admin/features'), { changes }, { params: { platform } });
  }

  /** Forgets the list, for example at sign out. */
  reset(): void {
    this.features.set(null);
    this.loadedAt = 0;
    this.wasAsked = false;
  }
}
