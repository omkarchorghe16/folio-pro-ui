import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';

/** Company details and store links as folio-accounts-api keeps them; an empty value means not set. */
export interface SiteSettings {
  legalName: string;
  registration: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  androidUrl: string;
  iosUrl: string;
  /** False while the admin has closed registration. */
  registrationOpen: boolean;
}

export const EMPTY_SITE_SETTINGS: SiteSettings = {
  legalName: '',
  registration: '',
  phone: '',
  email: '',
  address: '',
  website: '',
  androidUrl: '',
  iosUrl: '',
  registrationOpen: true,
};

/** Reads the details for the About page (open to everyone) and saves them for the admin. */
@Injectable({ providedIn: 'root' })
export class SiteSettingsService {
  private readonly http = inject(HttpClient);
  private loaded = false;

  readonly settings = signal<SiteSettings>(EMPTY_SITE_SETTINGS);

  /** Loads once; a failed load leaves the details empty, so the About page still shows its text. */
  ensureLoaded(): Observable<SiteSettings> {
    return this.loaded ? of(this.settings()) : this.load();
  }

  load(): Observable<SiteSettings> {
    return this.http.get<Partial<SiteSettings> | null>(accountsUrl('/api/v1/site')).pipe(
      // A missing field counts as empty, whatever shape the answer has.
      map((answer): SiteSettings => ({ ...EMPTY_SITE_SETTINGS, ...(answer && !Array.isArray(answer) ? answer : {}) })),
      tap((settings) => {
        this.settings.set(settings);
        this.loaded = true;
      }),
      catchError(() => of(this.settings())),
    );
  }

  /** Admin only: saves all details and keeps what the service answers. */
  save(settings: SiteSettings): Observable<SiteSettings> {
    return this.http.put<SiteSettings>(accountsUrl('/api/v1/admin/site'), settings).pipe(
      tap((saved) => {
        this.settings.set(saved);
        this.loaded = true;
      }),
    );
  }
}
