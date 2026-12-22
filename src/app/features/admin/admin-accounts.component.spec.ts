import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';
import { AdminAccountsComponent } from './admin-accounts.component';

const ADMIN: AdminAccount = {
  id: 1,
  username: 'admin',
  firstName: 'Admin',
  lastName: 'Account',
  email: 'admin@folio-pro.local',
  status: 'ACTIVE',
  createdAt: '2026-12-18T00:00:00Z',
};

describe('AdminAccountsComponent', () => {
  let fixture: ComponentFixture<AdminAccountsComponent>;
  let component: AdminAccountsComponent;
  let service: {
    getAdmins: ReturnType<typeof vi.fn>;
    resendInvite: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
    disableAdmin: ReturnType<typeof vi.fn>;
    enableAdmin: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    service = {
      getAdmins: vi.fn().mockReturnValue(of([ADMIN])),
      resendInvite: vi.fn(),
      changePassword: vi.fn(),
      disableAdmin: vi.fn(),
      enableAdmin: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [AdminAccountsComponent],
      providers: [{ provide: AdminAccountsService, useValue: service }],
    });
    fixture = TestBed.createComponent(AdminAccountsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lists the admins', () => {
    expect(fixture.nativeElement.textContent).toContain('admin@folio-pro.local');
  });

  it('shows a message and a retry when the list cannot load', () => {
    service.getAdmins.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
  });

  it('opens the Add an admin popup from the button and closes it again', () => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Add an admin')!.click();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-add-admin-dialog')).not.toBeNull();
    component.dialogOpen.set(false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-add-admin-dialog')).toBeNull();
  });

  it('shows the new admin, closes the popup and says where the email went', () => {
    component.dialogOpen.set(true);
    component.onAdded({ ...ADMIN, id: 2, username: 'ops', email: 'ops@example.com' });
    expect(component.admins().length).toBe(2);
    expect(component.dialogOpen()).toBe(false);
    expect(component.message()).toContain('Added ops');
    expect(component.message()).toContain('ops@example.com');
  });

  it('has an Edit button next to Send again that opens the popup with the details, and shows the saved ones', () => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    const edit = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-label="Edit admin"]')!;
    expect(edit.previousElementSibling?.textContent?.trim()).toBe('Send again');
    edit.click();
    fixture.detectChanges();
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('app-add-admin-dialog')!;
    expect(dialog.textContent).toContain('Edit admin');
    expect(dialog.querySelector<HTMLInputElement>('input[name="email"]')!.value).toBe('admin@folio-pro.local');
    component.onUpdated({ ...ADMIN, firstName: 'Changed' });
    fixture.detectChanges();
    expect(component.admins()[0].firstName).toBe('Changed');
    expect(component.editing()).toBeNull();
    expect(component.message()).toContain('Saved the details of admin');
  });

  it('sends an invitation again, or says why it could not', () => {
    service.resendInvite.mockReturnValue(of(undefined));
    component.resendInvite(ADMIN);
    expect(service.resendInvite).toHaveBeenCalledWith(1);
    expect(component.message()).toContain('new invitation was sent to admin@folio-pro.local');
    service.resendInvite.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.resendInvite(ADMIN);
    expect(component.message()).toContain('not reachable');
  });

  it('switches an admin off and on again', () => {
    service.disableAdmin.mockReturnValue(of({ ...ADMIN, status: 'DISABLED' }));
    component.toggle(ADMIN);
    expect(service.disableAdmin).toHaveBeenCalledWith(1);
    expect(component.admins()[0].status).toBe('DISABLED');
    expect(component.message()).toContain('switched off');
    service.enableAdmin.mockReturnValue(of(ADMIN));
    component.toggle(component.admins()[0]);
    expect(service.enableAdmin).toHaveBeenCalledWith(1);
    expect(component.admins()[0].status).toBe('ACTIVE');
  });

  it('says why an admin was not switched off', () => {
    service.disableAdmin.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { details: { admin: 'You cannot switch off your own account' } } })),
    );
    component.toggle(ADMIN);
    expect(component.message()).toContain('cannot switch off your own account');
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
    service.changePassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { details: { newPassword: 'Use 8 to 72 characters' } },
          }),
      ),
    );
    component.resetPassword(ADMIN, document.createElement('input'));
    expect(component.message()).toContain('Use 8 to 72 characters');
  });
});
