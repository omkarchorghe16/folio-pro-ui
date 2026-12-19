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
});
