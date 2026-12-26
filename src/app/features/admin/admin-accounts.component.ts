import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';
import { AddAdminDialogComponent } from './add-admin-dialog.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

/** Admin page section: the admin accounts, a form to add one, and a password reset for each. */
@Component({
  selector: 'app-admin-accounts',
  standalone: true,
  imports: [AddAdminDialogComponent, AppDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-admins">
      <h2 id="group-admins">Admin accounts</h2>
      <p class="research-note">
        Who can sign in to this page. A new admin gets an email with a link to choose their own password. A password you set here needs 8 to
        72 characters with a letter and a digit.
      </p>
      @if (error()) {
        <p class="research-error" role="alert">
          {{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button>
        </p>
      }
      <div class="table-wrap" tabindex="0" role="group" aria-label="Admin accounts table">
        <table class="admins-table">
          <caption class="visually-hidden">
            Admin accounts
          </caption>
          <thead>
            <tr>
              <th scope="col">Username</th>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Created</th>
              <th scope="col">Password</th>
              <th scope="col">Edit and invitation</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            @for (admin of admins(); track admin.id) {
              <tr>
                <th scope="row">{{ admin.username }}</th>
                <td>{{ admin.firstName }} {{ admin.lastName }}</td>
                <td>{{ admin.email }}</td>
                <td>{{ admin.createdAt | appDate }}</td>
                <td>
                  <input #reset type="password" autocomplete="new-password" [attr.aria-label]="'New password for ' + admin.username" />
                  <button type="button" class="research-button" (click)="resetPassword(admin, reset)">Set</button>
                </td>
                <td>
                  <button
                    type="button"
                    class="research-button"
                    [attr.aria-label]="'Send the invitation to ' + admin.username + ' again'"
                    (click)="resendInvite(admin)"
                  >
                    Send again
                  </button>
                  <button type="button" class="research-button" [attr.aria-label]="'Edit ' + admin.username" (click)="editing.set(admin)">
                    Edit
                  </button>
                </td>
                <td>
                  {{ admin.status === 'ACTIVE' ? 'Active' : 'Switched off' }}
                  <button
                    type="button"
                    class="research-button"
                    [attr.aria-label]="(admin.status === 'ACTIVE' ? 'Switch off ' : 'Switch on ') + admin.username"
                    (click)="toggle(admin)"
                  >
                    {{ admin.status === 'ACTIVE' ? 'Switch off' : 'Switch on' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">{{ isLoading() ? 'Loading…' : '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (message()) {
        <p class="research-note" role="status">{{ message() }}</p>
      }

      <button type="button" class="research-button primary add-admin-button" (click)="dialogOpen.set(true)">Add an admin</button>
      @if (dialogOpen()) {
        <app-add-admin-dialog (closed)="dialogOpen.set(false)" (added)="onAdded($event)" />
      }
      @if (editing(); as admin) {
        <app-add-admin-dialog [admin]="admin" (closed)="editing.set(null)" (updated)="onUpdated($event)" />
      }
    </section>
  `,
  styles: `
    .admins-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 16px;
      font-size: 13px;
    }
    .admins-table th,
    .admins-table td {
      padding: 8px 10px;
      text-align: left;
      border-bottom: 1px solid var(--color-border-strong);
    }
    .admins-table input {
      height: 32px;
      margin: 0 6px 0 0;
      padding: 0 8px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-sunken);
      color: var(--color-text-strong);
    }
    .add-admin-button {
      margin-bottom: 24px;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
})
export class AdminAccountsComponent implements OnInit {
  private readonly service = inject(AdminAccountsService);

  readonly admins = signal<AdminAccount[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly dialogOpen = signal(false);
  /** The admin whose details are open in the edit popup. */
  readonly editing = signal<AdminAccount | null>(null);

  /** The popup saved: the row shows the new details at once. */
  onUpdated(saved: AdminAccount): void {
    this.admins.update((admins) => admins.map((admin) => (admin.id === saved.id ? saved : admin)));
    this.editing.set(null);
    this.message.set(`Saved the details of ${saved.username}.`);
  }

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

  onAdded(created: AdminAccount): void {
    this.admins.update((admins) => [...admins, created]);
    this.dialogOpen.set(false);
    this.message.set(
      `Added ${created.username}. An email with their username and a link to choose a password was sent to ${created.email}.`,
    );
  }

  resendInvite(admin: AdminAccount): void {
    this.message.set('');
    this.service.resendInvite(admin.id).subscribe({
      next: () => this.message.set(`A new invitation was sent to ${admin.email}. The earlier link no longer works.`),
      error: (failure: unknown) => this.message.set(accountsErrorMessage(failure, 'The invitation was not sent.')),
    });
  }

  /** Switches an admin off (every sign-in ends, the account is kept) or back on. */
  toggle(admin: AdminAccount): void {
    this.message.set('');
    const turningOff = admin.status === 'ACTIVE';
    const call = turningOff ? this.service.disableAdmin(admin.id) : this.service.enableAdmin(admin.id);
    call.subscribe({
      next: (changed) => {
        this.admins.update((admins) => admins.map((found) => (found.id === changed.id ? changed : found)));
        this.message.set(
          turningOff ? `${admin.username} is switched off and signed out everywhere.` : `${admin.username} can sign in again.`,
        );
      },
      error: (failure: unknown) =>
        this.message.set(
          fieldErrors(failure)['admin'] ??
            accountsErrorMessage(failure, turningOff ? 'The admin was not switched off.' : 'The admin was not switched on.'),
        ),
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
        this.message.set(
          detail ? `The password was not changed: ${detail}.` : accountsErrorMessage(failure, 'The password was not changed.'),
        );
      },
    });
  }
}
