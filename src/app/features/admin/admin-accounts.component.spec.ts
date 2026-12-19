import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';
import { AdminAccountsComponent } from './admin-accounts.component';

const ADMIN: AdminAccount = {
  id: 1, username: 'admin', firstName: 'Admin', lastName: 'Account', email: 'admin@folio-pro.local', status: 'ACTIVE',
  createdAt: '2026-12-18T00:00:00Z',
};

describe('AdminAccountsComponent', () => {
  let fixture: ComponentFixture<AdminAccountsComponent>;
  let component: AdminAccountsComponent;
  let service: { getAdmins: ReturnType<typeof vi.fn>; createAdmin: ReturnType<typeof vi.fn>; changePassword: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = { getAdmins: vi.fn().mockReturnValue(of([ADMIN])), createAdmin: vi.fn(), changePassword: vi.fn() };
    TestBed.configureTestingModule({ imports: [AdminAccountsComponent], providers: [{ provide: AdminAccountsService, useValue: service }] });
    fixture = TestBed.createComponent(AdminAccountsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const submit = (event = new Event('submit')) =>
    component.addAdmin(event, ' ops ', 'Sunrise2026', 'Ops', 'One', 'ops@example.com');

  it('lists the admins', () => {
    expect(fixture.nativeElement.textContent).toContain('admin@folio-pro.local');
  });

  it('shows a message and a retry when the list cannot load', () => {
    service.getAdmins.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
  });

  it('adds an admin, trimming the username, and shows it in the list', () => {
    service.createAdmin.mockReturnValue(of({ ...ADMIN, id: 2, username: 'ops' }));
    submit({ preventDefault: vi.fn(), target: document.createElement('form') } as unknown as Event);
    expect(service.createAdmin).toHaveBeenCalledWith({
      username: 'ops', password: 'Sunrise2026', firstName: 'Ops', lastName: 'One', email: 'ops@example.com',
    });
    expect(component.admins().length).toBe(2);
    expect(component.message()).toContain('Added ops');
  });

  it('marks the fields the service refused', () => {
    service.createAdmin.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 409, error: { details: { username: 'An admin with this username already exists' } },
    })));
    submit();
    expect(component.problem('username')).toBe('An admin with this username already exists');
    expect(component.formError()).toContain('need your attention');
  });

  it('shows a general message when adding fails without field messages', () => {
    service.createAdmin.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    submit();
    expect(component.formError()).toContain('not reachable');
  });

  it('changes a password and clears the box', () => {
    service.changePassword.mockReturnValue(of(undefined));
    const input = document.createElement('input');
    input.value = 'Moonrise2027';
    component.resetPassword(ADMIN, input);
    expect(service.changePassword).toHaveBeenCalledWith(1, 'Moonrise2027');
    expect(input.value).toBe('');
    expect(component.message()).toContain('Changed the password of admin');
  });

  it('says why a password was not changed', () => {
    service.changePassword.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { details: { newPassword: 'Use 8 to 72 characters' } },
    })));
    component.resetPassword(ADMIN, document.createElement('input'));
    expect(component.message()).toContain('Use 8 to 72 characters');
  });
});
