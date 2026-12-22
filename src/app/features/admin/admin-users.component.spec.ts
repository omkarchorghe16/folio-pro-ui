import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminUserAccount } from '../../core/auth/auth.models';
import { AdminUsersComponent } from './admin-users.component';

const PERSON: AdminUserAccount = {
  id: 7,
  firstName: 'Asha',
  lastName: 'Rao',
  email: 'asha@example.com',
  countryCode: 'US',
  status: 'ACTIVE',
  createdAt: '2026-12-18T00:00:00Z',
  role: 'USER',
  locked: true,
  hasRecoveryCode: false,
  mustChangePassword: false,
};
const OTHER: AdminUserAccount = {
  ...PERSON,
  id: 8,
  firstName: 'Li',
  lastName: 'Wei',
  email: 'li@example.com',
  locked: false,
  hasRecoveryCode: true,
};
const ADMIN: AdminUserAccount = { ...OTHER, id: 1, firstName: 'Admin', lastName: 'Account', email: 'admin@folio-pro.local', role: 'ADMIN' };

describe('AdminUsersComponent', () => {
  let fixture: ComponentFixture<AdminUsersComponent>;
  let component: AdminUsersComponent;
  let service: {
    getUsers: ReturnType<typeof vi.fn>;
    unlockUser: ReturnType<typeof vi.fn>;
    issueTemporaryPassword: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    service = {
      getUsers: vi.fn().mockReturnValue(of({ accounts: [PERSON, OTHER, ADMIN], page: 0, size: 20, total: 3 })),
      unlockUser: vi.fn().mockReturnValue(of({ wasLocked: true })),
      issueTemporaryPassword: vi.fn().mockReturnValue(of({ temporaryPassword: 'Abcdefgh23jk' })),
      deleteUser: vi.fn().mockReturnValue(of(undefined)),
    };
    TestBed.configureTestingModule({ imports: [AdminUsersComponent], providers: [{ provide: AdminAccountsService, useValue: service }] });
    fixture = TestBed.createComponent(AdminUsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const button = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label)!;

  it('lists the people with who is locked and who has no recovery code', () => {
    expect(text()).toContain('asha@example.com');
    expect(text()).toContain('Locked');
    expect(text()).toContain('No recovery code');
    expect(text()).toContain('li@example.com');
  });

  it('offers no unlock or temporary password for an admin account', () => {
    expect(text()).toContain('Admin: set the password on Admin accounts');
    expect(fixture.nativeElement.querySelectorAll('button[aria-label^="Unlock"]').length).toBe(2);
  });

  it('shows a message and a retry when the list cannot load', () => {
    service.getUsers.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
  });

  it('shows one status per person: Locked, Active, Deleted or Switched off', () => {
    const [asha, li] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')].map((row) => row.textContent ?? '');
    expect(asha).toContain('Locked');
    expect(li).toContain('Active');
    expect(component.statusOf({ ...PERSON, locked: false, status: 'DELETED' })).toEqual({ label: 'Deleted', tone: 'neutral' });
    expect(component.statusOf({ ...PERSON, locked: false, status: 'DISABLED' }).label).toBe('Switched off');
  });

  it('asks the service for the search text, after a pause, from the first page', () => {
    vi.useFakeTimers();
    try {
      component.goTo(0);
      service.getUsers.mockClear();
      const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="search"]')!;
      box.value = 'wei';
      box.dispatchEvent(new Event('input'));
      expect(service.getUsers).not.toHaveBeenCalled();
      vi.advanceTimersByTime(300);
      expect(service.getUsers).toHaveBeenCalledWith(0, 20, 'wei');
    } finally {
      vi.useRealTimers();
    }
  });

  it('unlocks a sign in and clears the Locked mark', () => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-label="Unlock asha@example.com"]')!.click();
    fixture.detectChanges();
    expect(service.unlockUser).toHaveBeenCalledWith(7);
    expect(text()).toContain('Unlocked asha@example.com');
    expect(component.people().find((person) => person.id === 7)?.locked).toBe(false);
  });

  it('says so when nothing was locked', () => {
    service.unlockUser.mockReturnValue(of({ wasLocked: false }));
    component.unlock(OTHER);
    fixture.detectChanges();
    expect(text()).toContain('was not locked');
  });

  it('asks first, then shows the temporary password once and marks the person', () => {
    component.confirming.set(PERSON);
    fixture.detectChanges();
    expect(text()).toContain('signed out everywhere');
    expect(service.issueTemporaryPassword).not.toHaveBeenCalled();
    button('Give a temporary password').click();
    fixture.detectChanges();
    expect(service.issueTemporaryPassword).toHaveBeenCalledWith(7);
    expect(text()).toContain('Abcdefgh23jk');
    expect(component.confirming()).toBeNull();
    expect(component.people().find((person) => person.id === 7)?.mustChangePassword).toBe(true);
    button('Done').click();
    fixture.detectChanges();
    expect(text()).not.toContain('Abcdefgh23jk');
  });

  it('shows a message when the temporary password could not be made', () => {
    service.issueTemporaryPassword.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Account not found' } })),
    );
    component.issue(PERSON);
    fixture.detectChanges();
    expect(component.dialogError()).not.toBe('');
    expect(component.issued()).toBeNull();
  });

  it('asks first, then deletes the account and shows it as DELETED without actions', () => {
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-label="Delete the account of asha@example.com"]')!
      .click();
    fixture.detectChanges();
    expect(text()).toContain('Nothing is erased');
    expect(service.deleteUser).not.toHaveBeenCalled();
    button('Delete the account').click();
    fixture.detectChanges();
    expect(service.deleteUser).toHaveBeenCalledWith(7);
    expect(component.deleting()).toBeNull();
    expect(text()).toContain('Deleted the account of asha@example.com');
    expect(component.people().find((person) => person.id === 7)?.status).toBe('DELETED');
    expect(fixture.nativeElement.querySelector('button[aria-label="Delete the account of asha@example.com"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[aria-label="Unlock asha@example.com"]')).toBeNull();
    expect(text()).toContain('the email can register again');
  });

  it('keeps the person and shows a message when the delete fails', () => {
    service.deleteUser.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Account not found' } })));
    component.remove(PERSON);
    fixture.detectChanges();
    expect(component.dialogError()).not.toBe('');
    expect(component.people().find((person) => person.id === 7)?.status).not.toBe('DELETED');
  });

  it('does not offer delete for an admin account', () => {
    expect(fixture.nativeElement.querySelectorAll('button[aria-label^="Delete the account"]').length).toBe(2);
  });

  it('moves between pages and changes the page size', () => {
    service.getUsers.mockReturnValue(of({ accounts: [PERSON], page: 0, size: 1, total: 45 }));
    component.load();
    fixture.detectChanges();
    expect(component.pageCount()).toBe(3);
    expect(component.rangeText()).toBe('Showing 1–1 of 45');
    component.goTo(1);
    expect(service.getUsers).toHaveBeenLastCalledWith(1, 20, '');
    component.goTo(99);
    expect(component.page()).toBe(2);
    component.goTo(-5);
    expect(component.page()).toBe(0);
    const size = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('.pager select')!;
    size.value = '50';
    size.dispatchEvent(new Event('change'));
    expect(service.getUsers).toHaveBeenLastCalledWith(0, 50, '');
    expect(component.pageCount()).toBe(1);
  });
});
