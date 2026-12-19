import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { needsAccessToken } from '../auth/accounts-url';
import { EMPTY_SITE_SETTINGS, SiteSettingsService } from './site-settings.service';

describe('SiteSettingsService', () => {
  let service: SiteSettingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SiteSettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  it('loads the details once and fills a missing field with empty text', () => {
    service.ensureLoaded().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/site')).flush({ phone: '+1 555 0100' });
    expect(service.settings()).toEqual({ ...EMPTY_SITE_SETTINGS, phone: '+1 555 0100' });
    service.ensureLoaded().subscribe();
    http.expectNone((req) => req.url.endsWith('/api/v1/site'));
  });

  it('keeps empty details when the load fails or answers an unexpected shape', () => {
    service.load().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/site')).flush([]);
    expect(service.settings()).toEqual(EMPTY_SITE_SETTINGS);
    service.load().subscribe();
    http.expectOne((req) => req.url.endsWith('/api/v1/site')).flush('x', { status: 500, statusText: 'Server Error' });
    expect(service.settings()).toEqual(EMPTY_SITE_SETTINGS);
  });

  it('saves with PUT to the admin path and keeps what the service answers', () => {
    const saved = { ...EMPTY_SITE_SETTINGS, legalName: 'Acme' };
    service.save(saved).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/api/v1/admin/site'));
    expect(request.request.method).toBe('PUT');
    request.flush(saved);
    expect(service.settings().legalName).toBe('Acme');
  });

  it('sends no token to the public details call but sends one to the admin save', () => {
    expect(needsAccessToken('http://localhost:8083/api/v1/site')).toBe(false);
    expect(needsAccessToken('http://localhost:8083/api/v1/admin/site')).toBe(true);
  });
});
