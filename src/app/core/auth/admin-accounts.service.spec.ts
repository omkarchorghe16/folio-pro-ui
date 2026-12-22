import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminAccountsService } from './admin-accounts.service';

describe('AdminAccountsService', () => {
  let service: AdminAccountsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminAccountsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists, adds and changes the password of admins on the accounts service', () => {
    service.getAdmins().subscribe();
    http.expectOne('http://localhost:8083/api/v1/admin/admins').flush([]);

    const admin = { username: 'ops', password: 'Sunrise2026', firstName: 'O', lastName: 'P', email: 'o@example.com' };
    service.createAdmin(admin).subscribe();
    const create = http.expectOne('http://localhost:8083/api/v1/admin/admins');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(admin);
    create.flush({});

    service.changePassword(3, 'Moonrise2027').subscribe();
    const change = http.expectOne('http://localhost:8083/api/v1/admin/admins/3/password');
    expect(change.request.method).toBe('PUT');
    expect(change.request.body).toEqual({ newPassword: 'Moonrise2027' });
    change.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('changes an admin with PUT and sends no q without a search', () => {
    service.updateAdmin(3, { username: 'ops', firstName: 'Ops', lastName: 'One', email: 'ops@example.com' }).subscribe();
    const change = http.expectOne('http://localhost:8083/api/v1/admin/admins/3');
    expect(change.request.method).toBe('PUT');
    expect(change.request.body).toEqual({ username: 'ops', firstName: 'Ops', lastName: 'One', email: 'ops@example.com' });
    change.flush({});
    service.getUsers(0, 20).subscribe();
    expect(http.expectOne((r) => r.url.endsWith('/admin/accounts')).request.params.has('q')).toBe(false);
  });

  it('lists the people by page, unlocks a sign in and gives a temporary password', () => {
    service.getUsers(1, 20, ' wei ').subscribe();
    const list = http.expectOne((r) => r.url === 'http://localhost:8083/api/v1/admin/accounts');
    expect(list.request.params.get('q')).toBe('wei');
    expect(list.request.params.get('page')).toBe('1');
    expect(list.request.params.get('size')).toBe('20');
    list.flush({ accounts: [], page: 1, size: 20, total: 0 });

    let wasLocked = false;
    service.unlockUser(5).subscribe((answer) => (wasLocked = answer.wasLocked));
    const unlock = http.expectOne('http://localhost:8083/api/v1/admin/accounts/5/unlock');
    expect(unlock.request.method).toBe('POST');
    unlock.flush({ wasLocked: true });
    expect(wasLocked).toBe(true);

    let password = '';
    service.issueTemporaryPassword(5).subscribe((answer) => (password = answer.temporaryPassword));
    const issue = http.expectOne('http://localhost:8083/api/v1/admin/accounts/5/temporary-password');
    expect(issue.request.method).toBe('POST');
    issue.flush({ temporaryPassword: 'Abcdefgh23jk' });
    expect(password).toBe('Abcdefgh23jk');
  });
});
