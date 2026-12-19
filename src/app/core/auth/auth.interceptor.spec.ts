import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let token: string | null;

  beforeEach(() => {
    token = 'abc';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { accessToken: () => token } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('adds the token to the accounts and admin calls', () => {
    for (const url of ['http://localhost:8083/api/v1/accounts/me', 'http://localhost:8083/api/v1/admin/professions']) {
      http.get(url).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
      request.flush({});
    }
  });

  it('leaves sign in, registration and other services alone', () => {
    http.post('http://localhost:8083/api/v1/auth/login', {}).subscribe();
    http.get('http://localhost:8083/api/v1/registration/options').subscribe();
    http.get('http://localhost:8081/api/v1/watchlists').subscribe();
    for (const url of [
      'http://localhost:8083/api/v1/auth/login', 'http://localhost:8083/api/v1/registration/options',
      'http://localhost:8081/api/v1/watchlists',
    ]) {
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
});
