import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecoveryService } from './recovery.service';

describe('RecoveryService', () => {
  let service: RecoveryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RecoveryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('resets the password with the email, the recovery code and the new password, and returns the new code', () => {
    let code = '';
    service.resetWithCode('asha@example.com', 'K7QD-M2XP-9TBH-4WVE', 'Moonrise2027').subscribe((answer) => (code = answer.recoveryCode));
    const request = http.expectOne((r) => r.url.endsWith('/api/v1/auth/reset-with-code'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'asha@example.com', recoveryCode: 'K7QD-M2XP-9TBH-4WVE', newPassword: 'Moonrise2027' });
    request.flush({ recoveryCode: 'AAAA-BBBB-CCCC-DDDD' });
    expect(code).toBe('AAAA-BBBB-CCCC-DDDD');
  });

  it('asks for a reset link with the email', () => {
    service.forgotPassword('asha@example.com').subscribe();
    const request = http.expectOne((r) => r.url.endsWith('/api/v1/auth/forgot-password'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'asha@example.com' });
    request.flush(null, { status: 202, statusText: 'Accepted' });
  });

  it('sends the token and the new password', () => {
    service.resetPassword('tok', 'Moonrise2027').subscribe();
    const request = http.expectOne((r) => r.url.endsWith('/api/v1/auth/reset-password'));
    expect(request.request.body).toEqual({ token: 'tok', newPassword: 'Moonrise2027' });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('confirms the new email and returns it', () => {
    let email = '';
    service.confirmEmail('tok').subscribe((result) => (email = result.email));
    const request = http.expectOne((r) => r.url.endsWith('/api/v1/auth/confirm-email'));
    expect(request.request.body).toEqual({ token: 'tok' });
    request.flush({ email: 'new@example.com' });
    expect(email).toBe('new@example.com');
  });
});
