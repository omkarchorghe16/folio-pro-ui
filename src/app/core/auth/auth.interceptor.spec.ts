import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let token: string | null;
  let expire: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let page: object;
  let ensureSignedIn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    token = 'abc';
    expire = vi.fn();
    navigate = vi.fn();
    page = { firstChild: { routeConfig: { canActivateChild: [() => true] }, firstChild: null } };
    ensureSignedIn = vi.fn().mockReturnValue(of(true));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { accessToken: () => token, expire, ensureSignedIn } },
        { provide: Router, useValue: { navigate, currentNavigation: () => null, routerState: { snapshot: { root: page } } } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('adds the token to every call of the market data service, whatever the method', () => {
    for (const [method, url] of [
      ['GET', '/api/research/sectors?market=US'],
      ['POST', '/api/research/sectors'],
      ['DELETE', '/api/research/sectors/3?market=US'],
      ['POST', '/api/research/sectors/3/analyses?market=US'],
      ['GET', '/api/market/us'],
      ['GET', '/api/prompts'],
      ['PUT', '/api/prompts/ipo-analysis'],
      ['POST', '/api/digest/run'],
      ['POST', '/api/mutual-funds/sync'],
      ['GET', '/api/mutual-funds/sync'],
    ] as const) {
      http.request(method, url, { body: method === 'POST' || method === 'PUT' ? {} : undefined }).subscribe();
      const request = controller.expectOne((candidate) => candidate.url === url && candidate.method === method);
      expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
      request.flush({});
    }
  });

  it('leaves the deploy health check open', () => {
    http.get('/api/digest/health').subscribe();
    const request = controller.expectOne('/api/digest/health');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('adds the token to the calls of the accounts service and of the data service', () => {
    for (const url of [
      'http://localhost:8083/api/v1/accounts/me',
      'http://localhost:8083/api/v1/admin/professions',
      'http://localhost:8081/api/v1/watchlists',
      'http://localhost:8081/api/v1/users/7/stock-holdings/us',
    ]) {
      http.get(url).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
      request.flush({});
    }
  });

  it('swaps a token that is near its end before the call', () => {
    ensureSignedIn.mockImplementation(() => {
      token = 'renewed';
      return of(true);
    });
    http.get('http://localhost:8081/api/v1/watchlists').subscribe();
    const request = controller.expectOne('http://localhost:8081/api/v1/watchlists');
    expect(request.request.headers.get('Authorization')).toBe('Bearer renewed');
    request.flush({});
  });

  it('leaves sign in, registration and the public website details alone', () => {
    http.post('http://localhost:8083/api/v1/auth/login', {}).subscribe();
    http.get('http://localhost:8083/api/v1/registration/options').subscribe();
    for (const url of ['http://localhost:8083/api/v1/auth/login', 'http://localhost:8083/api/v1/registration/options']) {
      const request = controller.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('sends the open calls without a session, registration among them', () => {
    token = null;
    for (const path of ['registration', 'registration/options', 'auth/login', 'auth/reset-with-code', 'site']) {
      http.post(`http://localhost:8083/api/v1/${path}`, {}).subscribe();
      controller.expectOne(`http://localhost:8083/api/v1/${path}`).flush({});
    }
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends no call that needs a session without one, and leaves the page for sign in', () => {
    token = null;
    let status = 0;
    http.get('/api/research/sectors/3/analyses').subscribe({ error: (error) => (status = error.status) });
    controller.expectNone('/api/research/sectors/3/analyses');
    expect(status).toBe(401);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('sends no call when the token cannot be renewed', () => {
    ensureSignedIn.mockImplementation(() => {
      token = null;
      return of(false);
    });
    http.get('/api/market/us').subscribe({ error: () => undefined });
    controller.expectNone('/api/market/us');
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('drops the session and goes to sign in when the service says the sign-in is over', () => {
    let failed = false;
    http.get('http://localhost:8083/api/v1/accounts/me').subscribe({ error: () => (failed = true) });
    controller.expectOne('http://localhost:8083/api/v1/accounts/me').flush({}, { status: 401, statusText: 'x' });
    expect(failed).toBe(true);
    expect(expire).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('keeps the session for other failures, such as a wrong current password', () => {
    http.post('http://localhost:8083/api/v1/accounts/me/password', {}).subscribe({ error: () => undefined });
    controller.expectOne('http://localhost:8083/api/v1/accounts/me/password').flush({}, { status: 400, statusText: 'x' });
    expect(expire).not.toHaveBeenCalled();
  });
});
