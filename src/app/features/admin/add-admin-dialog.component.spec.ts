import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';
import { AddAdminDialogComponent } from './add-admin-dialog.component';

const CREATED: AdminAccount = {
  id: 2,
  username: 'ops',
  firstName: 'Ops',
  lastName: 'One',
  email: 'ops@example.com',
  status: 'ACTIVE',
  createdAt: '2026-12-19T00:00:00Z',
};

describe('AddAdminDialogComponent', () => {
  const createAdmin = vi.fn();
  let fixture: ComponentFixture<AddAdminDialogComponent>;
  let component: AddAdminDialogComponent;
  let page: HTMLElement;
  let added: AdminAccount[];
  let closed: number;

  beforeEach(() => {
    createAdmin.mockReset();
    HTMLDialogElement.prototype.showModal = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddAdminDialogComponent],
      providers: [{ provide: AdminAccountsService, useValue: { createAdmin } }],
    });
    fixture = TestBed.createComponent(AddAdminDialogComponent);
    component = fixture.componentInstance;
    added = [];
    closed = 0;
    component.added.subscribe((admin) => added.push(admin));
    component.closed.subscribe(() => closed++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  const type = (name: string, value: string): void => {
    const input = page.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const fillAll = (): void => {
    type('username', ' ops ');
    type('firstName', 'Ops');
    type('lastName', 'One');
    type('email', 'ops@example.com');
  };
  const submit = (): void => {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };

  it('opens as a modal and has no password box', () => {
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(page.querySelector('input[type="password"]')).toBeNull();
    expect(page.textContent).toContain('No password is sent or shown');
  });

  it('marks every empty or wrong box and does not send', () => {
    type('username', 'a@b');
    type('email', 'nope');
    submit();
    expect(createAdmin).not.toHaveBeenCalled();
    expect(page.querySelectorAll('[aria-invalid="true"]').length).toBe(4);
    expect(page.querySelector('.error-banner')?.textContent).toContain('Fill in every box');
    type('username', 'ops');
    expect(page.querySelectorAll('[aria-invalid="true"]').length).toBe(3);
  });

  it('sends the trimmed details without a password and reports the new admin', () => {
    createAdmin.mockReturnValue(of(CREATED));
    fillAll();
    submit();
    expect(createAdmin).toHaveBeenCalledWith({ username: 'ops', firstName: 'Ops', lastName: 'One', email: 'ops@example.com' });
    expect(added).toEqual([CREATED]);
  });

  it('marks the box the service refused and allows another try', () => {
    createAdmin.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { details: { username: 'An admin with this username already exists' } },
          }),
      ),
    );
    fillAll();
    submit();
    expect(component.problem('username')).toBe('An admin with this username already exists');
    expect(page.querySelector('.error-banner')?.textContent).toContain('See the marked boxes');
    expect(component.saving()).toBe(false);
    expect(added).toEqual([]);
  });

  it('shows a general message when the service is not reachable', () => {
    createAdmin.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fillAll();
    submit();
    expect(page.querySelector('.error-banner')?.textContent).toContain('not reachable');
  });

  it('closes from Cancel and Escape, but not while saving', () => {
    [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cancel')!.click();
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(closed).toBe(2);
    component.saving.set(true);
    component.requestClose();
    expect(closed).toBe(2);
  });
});
