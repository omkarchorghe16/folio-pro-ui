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

  it('loads the access matrix and saves one cell of it', () => {
    const matrix = [{ key: 'crypto', label: 'Crypto', access: { ADMIN: true, USER: false } }];
    service.loadAccess().subscribe((value) => expect(value).toEqual(matrix));
    http.expectOne('http://localhost:8083/api/v1/admin/features').flush(matrix);
    service.setAccess('crypto', 'USER', true).subscribe();
    const request = http.expectOne('http://localhost:8083/api/v1/admin/features/crypto/roles/USER');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isEnabled: true });
    request.flush(matrix);
  });

  it('lets a visit through when the page is on, and otherwise sends it to the dashboard, or Profile', () => {
    const run = (key: string): boolean | string => {
      let outcome: boolean | UrlTree = false;
      (TestBed.runInInjectionContext(() => featureGuard(key)({} as never, {} as never)) as Observable<boolean | UrlTree>)
        .subscribe((value) => (outcome = value));
      http.match(URL).forEach((request) => request.flush(LIST));
      return typeof outcome === 'boolean' ? outcome : TestBed.inject(Router).serializeUrl(outcome);
    };
    expect(run('dashboard')).toBe(true);
    expect(run('crypto')).toBe('/dashboard');
    service.features.set([{ key: 'dashboard', label: 'Dashboard', isEnabled: false }, ...LIST.slice(1)]);
    expect(run('crypto')).toBe('/profile');
  });
});
