import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { TokenResponse } from './auth.models';
import { SESSION_CHANNEL } from './session-channel';

const USER_TOKENS: TokenResponse = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  tokenType: 'Bearer',
  expiresInSeconds: 900,
  role: 'USER',
  accountId: 7,
};

function createService(stored?: object): { service: AuthService; http: HttpTestingController } {
  sessionStorage.clear();
  if (stored) {
    sessionStorage.setItem('folio-session', JSON.stringify(stored));
  }
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SESSION_CHANNEL, useValue: null }],
  });
  return { service: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController) };
}

describe('AuthService', () => {
  afterEach(() => sessionStorage.clear());

  it('starts signed out', () => {
    const { service } = createService();
    expect(service.isSignedIn()).toBe(false);
    expect(service.accessToken()).toBeNull();
  });

  it('signs in with an email and keeps the session for a reload', () => {
    const { service, http } = createService();
    service.login(' asha@example.com ', 'secret').subscribe();

    const request = http.expectOne('http://localhost:8083/api/v1/auth/login');
    expect(request.request.body).toEqual({ email: 'asha@example.com', password: 'secret' });
    request.flush(USER_TOKENS);

    expect(service.isSignedIn()).toBe(true);
    expect(service.isAdmin()).toBe(false);
    expect(service.accessToken()).toBe('access-1');
    expect(JSON.parse(sessionStorage.getItem('folio-session') ?? '{}').refreshToken).toBe('refresh-1');
    expect(createService(JSON.parse(sessionStorage.getItem('folio-session') ?? '{}')).service.isSignedIn()).toBe(true);
  });

  it('signs the admin in through the admin endpoint when the name has no @', () => {
    const { service, http } = createService();
    service.login('admin', 'pw').subscribe();

    const request = http.expectOne('http://localhost:8083/api/v1/auth/admin/login');
    expect(request.request.body).toEqual({ username: 'admin', password: 'pw' });
    request.flush({ ...USER_TOKENS, role: 'ADMIN', refreshToken: null, accountId: null });
    expect(service.isAdmin()).toBe(true);
  });

  it('does not sign in when the service refuses', () => {
    const { service, http } = createService();
    let failed = false;
    service.login('asha@example.com', 'bad').subscribe({ error: () => (failed = true) });
    http.expectOne('http://localhost:8083/api/v1/auth/login').flush({ detail: 'no' }, { status: 401, statusText: 'x' });
    expect(failed).toBe(true);
    expect(service.isSignedIn()).toBe(false);
  });

  it('ignores a damaged stored session', () => {
    sessionStorage.setItem('folio-session', '{not json');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    expect(TestBed.inject(AuthService).isSignedIn()).toBe(false);
  });

  it('lets a fresh token through without a call', () => {
    const { service, http } = createService({
      accessToken: 'a',
      refreshToken: 'r',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 600_000,
    });
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));
    http.expectNone('http://localhost:8083/api/v1/auth/refresh');
    expect(allowed).toBe(true);
  });

  it('swaps a token that is about to end and keeps the new one', () => {
    const { service, http } = createService({
      accessToken: 'old',
      refreshToken: 'r-old',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 1_000,
    });
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));

    const request = http.expectOne('http://localhost:8083/api/v1/auth/refresh');
    expect(request.request.body).toEqual({ refreshToken: 'r-old' });
    request.flush({ ...USER_TOKENS, accessToken: 'new', refreshToken: 'r-new' });

    expect(allowed).toBe(true);
    expect(service.accessToken()).toBe('new');
  });

  it('signs out when the refresh is refused', () => {
    const { service, http } = createService({
      accessToken: 'old',
      refreshToken: 'r-old',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() - 1,
    });
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));
    http.expectOne('http://localhost:8083/api/v1/auth/refresh').flush({}, { status: 401, statusText: 'x' });
    expect(allowed).toBe(false);
    expect(service.isSignedIn()).toBe(false);
    expect(sessionStorage.getItem('folio-session')).toBeNull();
  });

  it('keeps the session while the service cannot be reached, and uses a token that still works', () => {
    const stored = { accessToken: 'old', refreshToken: 'r-old', role: 'USER', accountId: 7, expiresAt: Date.now() + 5_000 };
    const { service, http } = createService(stored);
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));
    http.expectOne('http://localhost:8083/api/v1/auth/refresh').flush({}, { status: 503, statusText: 'x' });
    expect(allowed).toBe(true);
    expect(service.isSignedIn()).toBe(true);
  });

  it('tries the renewal of an expired token again before it gives up, without signing out', () => {
    vi.useFakeTimers();
    const stored = { accessToken: 'old', refreshToken: 'r-old', role: 'USER', accountId: 7, expiresAt: Date.now() - 1 };
    const { service, http } = createService(stored);
    let status: number | undefined;
    service.ensureSignedIn().subscribe({ error: (error) => (status = error.status) });
    for (const pause of [1_000, 3_000, 0]) {
      http.expectOne('http://localhost:8083/api/v1/auth/refresh').flush({}, { status: 502, statusText: 'x' });
      vi.advanceTimersByTime(pause);
    }
    expect(status).toBe(502);
    expect(service.isSignedIn()).toBe(true);

    // The service is back: the next call renews.
    service.ensureSignedIn().subscribe();
    http.expectOne('http://localhost:8083/api/v1/auth/refresh').flush(USER_TOKENS);
    expect(service.accessToken()).toBe('access-1');
    vi.useRealTimers();
  });

  it('signs out an expired admin session, which has no refresh token', () => {
    const { service } = createService({
      accessToken: 'a',
      refreshToken: null,
      role: 'ADMIN',
      accountId: null,
      expiresAt: Date.now() - 1,
    });
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));
    expect(allowed).toBe(false);
    expect(service.isSignedIn()).toBe(false);
  });

  it('says false without a session', () => {
    const { service } = createService();
    let allowed: boolean | undefined;
    service.ensureSignedIn().subscribe((value) => (allowed = value));
    expect(allowed).toBe(false);
  });

  it('signs out at once and tells the service to end the refresh token', () => {
    const { service, http } = createService({
      accessToken: 'a',
      refreshToken: 'r',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 600_000,
    });
    service.logout();
    expect(service.isSignedIn()).toBe(false);
    const request = http.expectOne('http://localhost:8083/api/v1/auth/logout');
    expect(request.request.body).toEqual({ refreshToken: 'r' });
    request.flush({}, { status: 500, statusText: 'x' });
  });

  it('drops the session without a call when the service ended it', () => {
    const { service, http } = createService({
      accessToken: 'a',
      refreshToken: 'r',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 600_000,
    });
    service.expire();
    expect(service.isSignedIn()).toBe(false);
    expect(sessionStorage.getItem('folio-session')).toBeNull();
    http.expectNone('http://localhost:8083/api/v1/auth/logout');
  });

  it('shares one renewal between calls made together, since a refresh token works once', () => {
    const { service, http } = createService({
      accessToken: 'a',
      refreshToken: 'r',
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 1000,
    });
    const results: boolean[] = [];
    service.ensureSignedIn().subscribe((value) => results.push(value));
    service.ensureSignedIn().subscribe((value) => results.push(value));
    const refresh = http.expectOne('http://localhost:8083/api/v1/auth/refresh');
    refresh.flush({ accessToken: 'b', refreshToken: 'r2', tokenType: 'Bearer', expiresInSeconds: 900, role: 'USER', accountId: 7 });
    expect(results).toEqual([true, true]);
    expect(service.accessToken()).toBe('b');
  });

  it('keeps the temporary-password flag from the sign in until the person has chosen their own password', () => {
    const { service, http } = createService();
    service.login('asha@example.com', 'Temp-pass-1').subscribe();
    http.expectOne('http://localhost:8083/api/v1/auth/login').flush({ ...USER_TOKENS, mustChangePassword: true });
    expect(service.mustChangePassword()).toBe(true);
    expect(JSON.parse(sessionStorage.getItem('folio-session') ?? '{}').mustChangePassword).toBe(true);

    service.passwordChanged();
    expect(service.mustChangePassword()).toBe(false);
    expect(service.isSignedIn()).toBe(true);
  });

  it('does not force a password change for an ordinary sign in', () => {
    const { service, http } = createService();
    service.login('asha@example.com', 'secret').subscribe();
    http.expectOne('http://localhost:8083/api/v1/auth/login').flush({ ...USER_TOKENS, mustChangePassword: false });
    expect(service.mustChangePassword()).toBe(false);
  });
});
