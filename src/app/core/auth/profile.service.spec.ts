import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminAccountsService } from './admin-accounts.service';
import { ProfileService } from './profile.service';

const BASE = 'http://localhost:8083/api/v1';

describe('ProfileService', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads and saves the profile', () => {
    service.getProfile().subscribe();
    http.expectOne(`${BASE}/accounts/me`).flush({});
    service.updateProfile({ firstName: 'A' } as never).subscribe();
    const save = http.expectOne(`${BASE}/accounts/me`);
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual({ firstName: 'A' });
    save.flush({});
  });

  it('changes the password with the current and the new one', () => {
    service.changePassword('old-pass1', 'new-pass2').subscribe();
    const request = http.expectOne(`${BASE}/accounts/me/password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ currentPassword: 'old-pass1', newPassword: 'new-pass2' });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('changes the email at once with the new address and the password', () => {
    let answer: { email: string } | undefined;
    service.changeEmail('new@example.com', 'Sunrise2026').subscribe((result) => (answer = result));
    const request = http.expectOne(`${BASE}/accounts/me/email`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ newEmail: 'new@example.com', password: 'Sunrise2026' });
    request.flush({ email: 'new@example.com' });
    expect(answer).toEqual({ email: 'new@example.com' });
  });

  it('makes a new recovery code with the password and returns it', () => {
    let code = '';
    service.createRecoveryCode('Sunrise2026').subscribe((answer) => (code = answer.recoveryCode));
    const request = http.expectOne(`${BASE}/accounts/me/recovery-code`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ currentPassword: 'Sunrise2026' });
    request.flush({ recoveryCode: 'K7QD-M2XP-9TBH-4WVE' });
    expect(code).toBe('K7QD-M2XP-9TBH-4WVE');
  });

  it('lists and ends sign-ins and reads the activity by page', () => {
    service.getSignIns().subscribe();
    http.expectOne(`${BASE}/accounts/me/sessions`).flush([]);
    service.endSignIn('a/b').subscribe();
    const end = http.expectOne(`${BASE}/accounts/me/sessions/a%2Fb`);
    expect(end.request.method).toBe('DELETE');
    end.flush(null, { status: 204, statusText: 'No Content' });
    service.getActivity(2, 10).subscribe();
    const activity = http.expectOne((candidate) => candidate.url === `${BASE}/accounts/me/activity`);
    expect(activity.request.params.get('page')).toBe('2');
    expect(activity.request.params.get('size')).toBe('10');
    activity.flush({ activity: [], page: 2, size: 10, total: 0 });
  });
});

describe('AdminAccountsService activity calls', () => {
  it("reads everyone's activity, or one account's, and ends a sign-in", () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(AdminAccountsService);
    const http = TestBed.inject(HttpTestingController);

    service.getActivity(0, 20, null).subscribe();
    const all = http.expectOne((candidate) => candidate.url === `${BASE}/admin/activity`);
    expect(all.request.params.has('accountId')).toBe(false);
    all.flush({ activity: [], page: 0, size: 20, total: 0 });

    service.getActivity(1, 20, 7).subscribe();
    const one = http.expectOne((candidate) => candidate.url === `${BASE}/admin/activity`);
    expect(one.request.params.get('accountId')).toBe('7');
    one.flush({ activity: [], page: 1, size: 20, total: 0 });

    service.getSignIns().subscribe();
    http.expectOne(`${BASE}/admin/sessions`).flush([]);
    service.endSignIn('s1').subscribe();
    const end = http.expectOne(`${BASE}/admin/sessions/s1`);
    expect(end.request.method).toBe('DELETE');
    end.flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });
});
