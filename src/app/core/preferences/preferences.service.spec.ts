import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { DEFAULT_PREFERENCES, PAGE_ROUTES, PreferencesService, marketOf } from './preferences.service';

describe('PreferencesService', () => {
  const signedIn = signal(true);
  let service: PreferencesService;
  let http: HttpTestingController;

  beforeEach(() => {
    signedIn.set(true);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { isSignedIn: signedIn } }],
    });
    service = TestBed.inject(PreferencesService);
    http = TestBed.inject(HttpTestingController);
  });

  it('loads once and treats a missing start page as the default', () => {
    service.ensureLoaded().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences')).flush({ defaultMarket: 'INDIA', hideAmounts: true });
    expect(service.preferences()).toEqual({ startPage: null, defaultMarket: 'INDIA', hideAmounts: true });
    service.ensureLoaded().subscribe();
    http.expectNone((req) => req.url.endsWith('/api/v1/accounts/me/preferences'));
  });

  it('keeps the defaults when the load fails', () => {
    service.load().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences')).flush('x', { status: 500, statusText: 'Server Error' });
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('saves with PUT and keeps what the service answers', () => {
    service.save({ startPage: 'sectors', defaultMarket: 'INDIA', hideAmounts: false }).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences'));
    expect(request.request.method).toBe('PUT');
    request.flush({ startPage: 'sectors', defaultMarket: 'INDIA', hideAmounts: false });
    expect(service.preferences().startPage).toBe('sectors');
  });

  it('opens the chosen page after sign in, else the admin page for an admin and the dashboard for anyone else', () => {
    expect(service.startRoute(true)).toBe('/admin');
    expect(service.startRoute(false)).toBe('/dashboard');
    service.preferences.set({ startPage: 'watchlist-india', defaultMarket: 'US', hideAmounts: false });
    expect(service.startRoute(false)).toBe(PAGE_ROUTES['watchlist-india']);
    service.preferences.set({ startPage: 'gone', defaultMarket: 'US', hideAmounts: false });
    expect(service.startRoute(false)).toBe('/dashboard');
  });

  it('forgets the choices at sign out', () => {
    service.preferences.set({ startPage: 'ipo', defaultMarket: 'INDIA', hideAmounts: true });
    signedIn.set(false);
    TestBed.tick();
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('spells the market the way each page does', () => {
    const india = { ...DEFAULT_PREFERENCES, defaultMarket: 'INDIA' as const };
    expect(marketOf(india, 'India')).toBe('India');
    expect(marketOf(india, 'INDIA')).toBe('INDIA');
    expect(marketOf(DEFAULT_PREFERENCES, 'India')).toBe('US');
  });
});
