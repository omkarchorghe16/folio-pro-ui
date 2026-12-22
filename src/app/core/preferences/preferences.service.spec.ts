import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AiProvidersService } from '../ai/ai-providers.service';
import { AuthService } from '../auth/auth.service';
import { displayFormats } from './display-format';
import { DEFAULT_PREFERENCES, Preferences, PreferencesService, marketOf } from './preferences.service';

const CHOSEN: Preferences = { ...DEFAULT_PREFERENCES, startPage: 'sectors', defaultMarket: 'INDIA' };

describe('PreferencesService', () => {
  const signedIn = signal(true);
  const offered = signal<('GEMINI' | 'GROQ' | 'CLAUDE')[]>(['GEMINI', 'GROQ']);
  let service: PreferencesService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    signedIn.set(true);
    offered.set(['GEMINI', 'GROQ']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isSignedIn: signedIn } },
        { provide: AiProvidersService, useValue: { providers: offered } },
      ],
    });
    service = TestBed.inject(PreferencesService);
    http = TestBed.inject(HttpTestingController);
  });

  it('loads once and treats a missing start page as the default', () => {
    service.ensureLoaded().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences')).flush({ defaultMarket: 'INDIA', hideAmounts: true });
    expect(service.preferences()).toEqual({ ...DEFAULT_PREFERENCES, defaultMarket: 'INDIA', hideAmounts: true });
    service.ensureLoaded().subscribe();
    http.expectNone((req) => req.url.endsWith('/api/v1/accounts/me/preferences'));
  });

  it('keeps the defaults when the load fails', () => {
    service.load().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences')).flush('x', { status: 500, statusText: 'Server Error' });
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('saves with PUT and keeps what the service answers', () => {
    service.save(CHOSEN).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences'));
    expect(request.request.method).toBe('PUT');
    request.flush(CHOSEN);
    expect(service.preferences().startPage).toBe('sectors');
  });

  it('always starts on Admin for an admin and the Dashboard for anyone else, whatever start page was saved earlier', () => {
    expect(service.startRoute(true)).toBe('/admin');
    expect(service.startRoute(false)).toBe('/dashboard');
    service.preferences.set({ ...DEFAULT_PREFERENCES, startPage: 'watchlist-india' });
    expect(service.startRoute(false)).toBe('/dashboard');
    expect(service.startRoute(true)).toBe('/admin');
  });

  it('forgets the choices at sign out', () => {
    service.preferences.set({ ...DEFAULT_PREFERENCES, startPage: 'ipo', defaultMarket: 'INDIA', hideAmounts: true, dateFormat: 'ISO' });
    signedIn.set(false);
    TestBed.tick();
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('applies the date and number format and the compact class while signed in, and undoes them at sign out', () => {
    service.preferences.set({ ...DEFAULT_PREFERENCES, dateFormat: 'ISO', numberFormat: 'INDIAN', compactTables: true });
    TestBed.tick();
    expect(displayFormats.date()).toBe('ISO');
    expect(displayFormats.number()).toBe('INDIAN');
    expect(document.body.classList.contains('compact-tables')).toBe(true);
    signedIn.set(false);
    TestBed.tick();
    TestBed.tick();
    expect(displayFormats.date()).toBe('DMY');
    expect(displayFormats.number()).toBe('AUTO');
    expect(document.body.classList.contains('compact-tables')).toBe(false);
  });

  it('asks for Gemini with its Groq fallback unless the person chose Groq', () => {
    expect(service.analysisChoice()).toBe('AUTO');
    service.preferences.set({ ...DEFAULT_PREFERENCES, aiProvider: 'GROQ' });
    expect(service.analysisChoice()).toBe('GROQ');
  });

  it('uses Claude as the first choice only while this person may use it', () => {
    service.preferences.set({ ...DEFAULT_PREFERENCES, aiProvider: 'CLAUDE' });
    expect(service.defaultProvider()).toBe('GEMINI');
    expect(service.analysisChoice()).toBe('AUTO');

    offered.set(['GEMINI', 'GROQ', 'CLAUDE']);

    expect(service.defaultProvider()).toBe('CLAUDE');
    expect(service.analysisChoice()).toBe('CLAUDE');
  });

  it('starts in the last theme used in this browser, applies the saved one, and toggles and saves it', () => {
    expect(service.theme()).toBe('DARK');
    service.toggleTheme();
    TestBed.tick();
    const put = http.expectOne((req) => req.method === 'PUT');
    expect(put.request.body.theme).toBe('LIGHT');
    put.flush({ ...DEFAULT_PREFERENCES, theme: 'LIGHT' });
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('folio-theme')).toBe('light');
  });

  it('goes back to the earlier theme when saving the new one fails', () => {
    service.toggleTheme();
    http.expectOne((req) => req.method === 'PUT').flush('no', { status: 500, statusText: 'Server Error' });
    TestBed.tick();
    expect(service.theme()).toBe('DARK');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('spells the market the way each page does', () => {
    const india = { ...DEFAULT_PREFERENCES, defaultMarket: 'INDIA' as const };
    expect(marketOf(india, 'India')).toBe('India');
    expect(marketOf(india, 'INDIA')).toBe('INDIA');
    expect(marketOf(DEFAULT_PREFERENCES, 'India')).toBe('US');
  });
});
