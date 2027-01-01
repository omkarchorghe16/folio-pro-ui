import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Observable } from 'rxjs';
import { FeatureFlagsService } from './feature-flags.service';
import { featureGuard } from './feature.guard';

const URL = 'http://localhost:8083/api/v1/accounts/features';
const LIST = [
  { key: 'dashboard', label: 'Dashboard', isEnabled: true },
  { key: 'crypto', label: 'Crypto', isEnabled: false },
];

describe('FeatureFlagsService and featureGuard', () => {
  let service: FeatureFlagsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    service = TestBed.inject(FeatureFlagsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('counts every page as on until the list says otherwise', () => {
    expect(service.isEnabled('crypto')).toBe(true);
    service.load().subscribe();
    http.expectOne(URL).flush(LIST);
    expect(service.isEnabled('crypto')).toBe(false);
    expect(service.isEnabled('dashboard')).toBe(true);
    expect(service.isEnabled('unknown')).toBe(true);
  });

  it('keeps every page on when the list cannot be loaded, and asks only when the answer is old', () => {
    service.ensureFresh().subscribe();
    http.expectOne(URL).flush({}, { status: 500, statusText: 'x' });
    expect(service.isEnabled('crypto')).toBe(true);
    service.ensureFresh().subscribe();
    http.expectOne(URL).flush(LIST);
    service.ensureFresh().subscribe();
    http.expectNone(URL);
    service.reset();
    expect(service.features()).toBeNull();
  });

  it('never lets a later click wait for the list: an old one is renewed in the background', () => {
    vi.useFakeTimers();
    try {
      const first = vi.fn();
      service.ensureFresh().subscribe(first);
      expect(first).not.toHaveBeenCalled();
      http.expectOne(URL).flush(LIST);
      expect(first).toHaveBeenCalledOnce();

      vi.advanceTimersByTime(31_000);
      const later = vi.fn();
      service.ensureFresh().subscribe(later);
      expect(later).toHaveBeenCalledOnce();
      http.expectOne(URL).flush([{ key: 'crypto', label: 'Crypto', isEnabled: true }]);
      expect(service.isEnabled('crypto')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('loads the access matrix and saves only the switches that changed, in one call', () => {
    const matrix = [{ key: 'crypto', label: 'Crypto', access: { ADMIN: true, USER: false } }];
    service.loadAccess('IOS').subscribe((value) => expect(value).toEqual(matrix));
    http.expectOne('http://localhost:8083/api/v1/admin/features?platform=IOS').flush(matrix);
    service
      .saveAccess('IOS', [
        { key: 'crypto', role: 'USER', isEnabled: true },
        { key: 'ipo', role: 'USER', indiaEnabled: false },
      ])
      .subscribe();
    const request = http.expectOne('http://localhost:8083/api/v1/admin/features?platform=IOS');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      changes: [
        { key: 'crypto', role: 'USER', isEnabled: true },
        { key: 'ipo', role: 'USER', indiaEnabled: false },
      ],
    });
    request.flush(matrix);
  });

  it('hides a market of a page for the role, and closes a page whose markets are all off', () => {
    service.features.set([
      { key: 'ipo', label: 'IPO', isEnabled: true, usEnabled: false, indiaEnabled: true, markets: ['US', 'INDIA'] },
      { key: 'etfs', label: 'ETFs', isEnabled: true, usEnabled: false, indiaEnabled: false, markets: ['US', 'INDIA'] },
      { key: 'mutual-funds', label: 'Mutual Funds', isEnabled: true, usEnabled: true, indiaEnabled: false, markets: ['INDIA'] },
      { key: 'sectors', label: 'Sectors', isEnabled: false, usEnabled: true, indiaEnabled: true, markets: ['US', 'INDIA'] },
      { key: 'crypto', label: 'Crypto', isEnabled: true, usEnabled: true, indiaEnabled: true, markets: [] },
    ]);
    expect(service.enabledMarkets('ipo')).toEqual(['INDIA']);
    expect(service.isEnabled('ipo')).toBe(true);
    expect(service.isEnabled('etfs')).toBe(false);
    expect(service.isEnabled('mutual-funds')).toBe(false);
    expect(service.isEnabled('sectors')).toBe(false);
    expect(service.enabledMarkets('sectors')).toEqual([]);
    expect(service.isEnabled('crypto')).toBe(true);
    // Nothing is hidden before the list arrives or for a page the list does not know.
    expect(service.enabledMarkets('unknown')).toEqual(['US', 'INDIA']);
    service.reset();
    expect(service.enabledMarkets('ipo')).toEqual(['US', 'INDIA']);
  });

  it('picks the preferred market when it is allowed and otherwise the first allowed one', () => {
    service.features.set([{ key: 'ipo', label: 'IPO', isEnabled: true, usEnabled: false, indiaEnabled: true, markets: ['US', 'INDIA'] }]);
    expect(service.pickMarket('ipo', 'US', ['US', 'India'])).toBe('India');
    expect(service.pickMarket('ipo', 'India', ['US', 'India'])).toBe('India');
    expect(service.allowsMarket('ipo', 'India')).toBe(true);
    expect(service.allowsMarket('ipo', 'US')).toBe(false);
    expect(service.pickMarket('etfs', 'US', ['US', 'India'])).toBe('US');
  });

  it('lets a visit through when the page is on, and otherwise sends it to the dashboard, or Profile', () => {
    const run = (key: string): boolean | string => {
      let outcome: boolean | UrlTree = false;
      (TestBed.runInInjectionContext(() => featureGuard(key)({} as never, {} as never)) as Observable<boolean | UrlTree>).subscribe(
        (value) => (outcome = value),
      );
      http.match(URL).forEach((request) => request.flush(LIST));
      return typeof outcome === 'boolean' ? outcome : TestBed.inject(Router).serializeUrl(outcome);
    };
    expect(run('dashboard')).toBe(true);
    expect(run('crypto')).toBe('/dashboard');
    service.features.set([{ key: 'dashboard', label: 'Dashboard', isEnabled: false }, ...LIST.slice(1)]);
    expect(run('crypto')).toBe('/profile');
  });
});
