import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

/** Admin page section: the admin accounts, a form to add one, and a password reset for each. */
@Component({
  selector: 'app-admin-accounts',
  standalone: true,
  imports: [AppDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-admins">
      <h2 id="group-admins">Admin accounts</h2>
      <p class="research-note">Who can sign in to this page. Passwords need 8 to 72 characters with a letter and a digit.</p>
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button></p>
      }
      <table class="admins-table">
        <caption class="visually-hidden">Admin accounts</caption>
        <thead><tr><th scope="col">Username</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Created</th><th scope="col">Password</th></tr></thead>
        <tbody>
          @for (admin of admins(); track admin.id) {
            <tr>
              <th scope="row">{{ admin.username }}</th>
              <td>{{ admin.firstName }} {{ admin.lastName }}</td>
              <td>{{ admin.email }}</td>
              <td>{{ admin.createdAt | appDate }}</td>
              <td>
                <input #reset type="password" autocomplete="new-password" [attr.aria-label]="'New password for ' + admin.username">
                <button type="button" class="research-button" (click)="resetPassword(admin, reset)">Set</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5">{{ isLoading() ? 'Loading…' : '—' }}</td></tr>
          }
        </tbody>
      </table>
      @if (message()) { <p class="research-note" role="status">{{ message() }}</p> }

      <form class="add-admin" (submit)="addAdmin($event, username.value, password.value, firstName.value, lastName.value, email.value)">
        <h3 class="group-title">Add an admin</h3>
        <label>Username <input #username autocomplete="off" autocapitalize="none" [attr.aria-invalid]="problem('username') ? 'true' : null"></label>
        <span class="field-error" role="alert">{{ problem('username') }}</span>
        <label>Password <input #password type="password" autocomplete="new-password" [attr.aria-invalid]="problem('password') ? 'true' : null"></label>
        <span class="field-error" role="alert">{{ problem('password') }}</span>
        <label>First name <input #firstName autocomplete="off" [attr.aria-invalid]="problem('firstName') ? 'true' : null"></label>
        <span class="field-error" role="alert">{{ problem('firstName') }}</span>
        <label>Last name <input #lastName autocomplete="off" [attr.aria-invalid]="problem('lastName') ? 'true' : null"></label>
        <span class="field-error" role="alert">{{ problem('lastName') }}</span>
        <label>Email <input #email type="email" autocomplete="off" [attr.aria-invalid]="problem('email') ? 'true' : null"></label>
        <span class="field-error" role="alert">{{ problem('email') }}</span>
        @if (formError()) { <p class="research-error" role="alert">{{ formError() }}</p> }
        <button type="submit" class="research-button">Add admin</button>
      </form>
    </section>
  `,
  styles: `
    .admins-table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; font-size: 13px; }
    .admins-table th, .admins-table td { padding: 8px 10px; text-align: left; border-bottom: 1px solid var(--c-293448); }
    .admins-table input, .add-admin input { height: 32px; margin: 0 6px 0 0; padding: 0 8px; border: 1px solid var(--c-293448); border-radius: 6px; background: var(--c-0a0d13); color: var(--c-e7ebf4); }
    .add-admin { display: grid; gap: 4px; max-width: 360px; margin-bottom: 24px; }
    .add-admin label { display: grid; gap: 4px; font-size: 12px; color: var(--c-94a1b7); }
    .field-error { min-height: 14px; color: var(--c-ff8a8a); font-size: 12px; }
    .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class AdminAccountsComponent implements OnInit {
  private readonly service = inject(AdminAccountsService);

  readonly admins = signal<AdminAccount[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly formError = signal('');
  readonly problems = signal<Record<string, string>>({});

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.service.getAdmins().subscribe({
      next: (admins) => {
        this.admins.set(admins);
        this.isLoading.set(false);
      },
      error: (failure: unknown) => {
        this.isLoading.set(false);
        this.error.set(accountsErrorMessage(failure, 'The admin accounts could not be loaded.'));
      },
    });
  }

  problem(field: string): string {
    return this.problems()[field] ?? '';
  }

  addAdmin(event: Event, username: string, password: string, firstName: string, lastName: string, email: string): void {
    event.preventDefault();
    this.message.set('');
    this.formError.set('');
    this.problems.set({});
    this.service.createAdmin({ username: username.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim() })
      .subscribe({
        next: (created) => {
          this.admins.update((admins) => [...admins, created]);
          this.message.set(`Added ${created.username}.`);
          (event.target as HTMLFormElement).reset();
        },
        error: (failure: unknown) => {
          const fields = fieldErrors(failure);
          this.problems.set(fields);
          this.formError.set(Object.keys(fields).length ? 'Some answers need your attention.'
            : accountsErrorMessage(failure, 'The admin could not be added.'));
        },
      });
  }

  resetPassword(admin: AdminAccount, input: HTMLInputElement): void {
    this.message.set('');
    this.service.changePassword(admin.id, input.value).subscribe({
      next: () => {
        input.value = '';
        this.message.set(`Changed the password of ${admin.username}.`);
      },
      error: (failure: unknown) => {
        const detail = Object.values(fieldErrors(failure))[0];
        this.message.set(detail ? `The password was not changed: ${detail}.` : accountsErrorMessage(failure, 'The password was not changed.'));
      },
    });
  }
}
