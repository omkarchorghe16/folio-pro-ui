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
  let ensureSignedIn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    token = 'abc';
    expire = vi.fn();
    navigate = vi.fn();
    ensureSignedIn = vi.fn().mockReturnValue(of(true));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { accessToken: () => token, expire, ensureSignedIn } },
        { provide: Router, useValue: { navigateByUrl: navigate } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('adds the token to the two calls that add a sector or an industry, and to no other call of the market data service', () => {
    for (const url of ['/api/research/sectors', '/api/research/sectors/3/industries?market=US']) {
      http.post(url, {}).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
      request.flush({});
    }
    http.delete('/api/research/sectors/3?market=US').subscribe();
    const removal = controller.expectOne('/api/research/sectors/3?market=US');
    expect(removal.request.headers.get('Authorization')).toBe('Bearer abc');
    removal.flush(null);
    for (const [method, url] of [
      ['GET', '/api/research/sectors?market=US'],
      ['POST', '/api/research/sectors/3/analyses?market=US'],
      ['GET', '/api/research/sectors/3/industries?market=US'],
    ] as const) {
      http.request(method, url, { body: method === 'POST' ? {} : undefined }).subscribe();
      const request = controller.expectOne((candidate) => candidate.url === url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('adds the token to the AI prompt calls and the job starts, but not to the status reads', () => {
    for (const [method, url] of [
      ['GET', '/api/prompts'],
      ['PUT', '/api/prompts/ipo-analysis'],
      ['DELETE', '/api/prompts/ipo-analysis'],
      ['POST', '/api/digest/run'],
      ['POST', '/api/india/nse/sync'],
      ['POST', '/api/us/nasdaq/sync'],
      ['POST', '/api/mutual-funds/sync'],
    ] as const) {
      http.request(method, url, { body: method === 'GET' || method === 'DELETE' ? undefined : {} }).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
      request.flush({});
    }
    for (const url of ['/api/digest/health', '/api/mutual-funds/sync', '/api/india/nse/sync']) {
      http.get(url).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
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

  it('leaves sign in, registration and the market data service alone', () => {
    http.post('http://localhost:8083/api/v1/auth/login', {}).subscribe();
    http.get('http://localhost:8083/api/v1/registration/options').subscribe();
    http.get('/api/market/us').subscribe();
    for (const url of ['http://localhost:8083/api/v1/auth/login', 'http://localhost:8083/api/v1/registration/options', '/api/market/us']) {
      const request = controller.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('sends nothing extra when nobody is signed in', () => {
    token = null;
    http.get('http://localhost:8083/api/v1/accounts/me').subscribe();
    const request = controller.expectOne('http://localhost:8083/api/v1/accounts/me');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('drops the session and goes to sign in when the service says the sign-in is over', () => {
    let failed = false;
    http.get('http://localhost:8083/api/v1/accounts/me').subscribe({ error: () => (failed = true) });
    controller.expectOne('http://localhost:8083/api/v1/accounts/me').flush({}, { status: 401, statusText: 'x' });
    expect(failed).toBe(true);
    expect(expire).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('keeps the session for other failures, such as a wrong current password', () => {
    http.post('http://localhost:8083/api/v1/accounts/me/password', {}).subscribe({ error: () => undefined });
    controller.expectOne('http://localhost:8083/api/v1/accounts/me/password').flush({}, { status: 400, statusText: 'x' });
    expect(expire).not.toHaveBeenCalled();
  });
});
