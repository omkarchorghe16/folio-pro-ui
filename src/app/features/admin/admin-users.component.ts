import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminUserAccount } from '../../core/auth/auth.models';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

const PAGE_SIZE = 20;

/**
 * Admin page section: everyone who registered, with who is locked out, who has no recovery code and who still has a temporary
 * password. The admin can open a locked sign in and, for someone who lost both the password and the recovery code, give a
 * temporary password (shown once, to hand over). No email is involved.
 */
@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [AppDatePipe, DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-users">
      <h2 id="group-users">People</h2>
      <p class="research-note">
        Everyone who registered, newest first. <strong>Delete</strong> closes an account but keeps its data (the state becomes DELETED) and
        frees the email. <strong>Unlock</strong> lets a person try again at once after too many wrong passwords or recovery codes.
        <strong>Temporary password</strong> is for someone who lost both the password and the recovery code: you hand the password over
        yourself and they must choose their own at the next sign in.
      </p>
      @if (error()) {
        <p class="research-error" role="alert">
          {{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button>
        </p>
      }
      <label class="filter"
        >Find a person
        <input type="search" placeholder="Name or email" autocomplete="off" (input)="query.set(value($event))" />
      </label>
      <table class="users-table">
        <caption class="visually-hidden">
          People who registered
        </caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Registered</th>
            <th scope="col">State</th>
            <th scope="col">Help</th>
          </tr>
        </thead>
        <tbody>
          @for (person of visible(); track person.id) {
            <tr>
              <th scope="row">{{ person.firstName }} {{ person.lastName }}</th>
              <td>{{ person.email }}</td>
              <td>{{ person.createdAt | appDate }}</td>
              <td>
                @if (person.locked) {
                  <span class="badge warn">Locked</span>
                }
                @if (person.mustChangePassword) {
                  <span class="badge">Temporary password waiting</span>
                }
                @if (person.role === 'USER' && !person.hasRecoveryCode) {
                  <span class="badge">No recovery code</span>
                }
                @if (person.status !== 'ACTIVE') {
                  <span class="badge">{{ person.status }}</span>
                }
                @if (isPlain(person)) {
                  —
                }
              </td>
              <td>
                @if (canHelp(person)) {
                  <button
                    type="button"
                    class="research-button"
                    [attr.aria-label]="'Unlock ' + person.email"
                    [disabled]="busyId() === person.id"
                    (click)="unlock(person)"
                  >
                    Unlock
                  </button>
                  <button
                    type="button"
                    class="research-button"
                    [attr.aria-label]="'Give ' + person.email + ' a temporary password'"
                    [disabled]="busyId() === person.id"
                    (click)="confirming.set(person)"
                  >
                    Temporary password
                  </button>
                  <button
                    type="button"
                    class="research-button danger"
                    [attr.aria-label]="'Delete the account of ' + person.email"
                    [disabled]="busyId() === person.id"
                    (click)="deleting.set(person)"
                  >
                    Delete
                  </button>
                } @else if (person.status === 'DELETED') {
                  <span class="muted">Deleted. The data is kept; the email can register again.</span>
                } @else {
                  <span class="muted">Admin: set the password on Admin accounts</span>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5">{{ isLoading() ? 'Loading…' : 'No one found.' }}</td>
            </tr>
          }
        </tbody>
      </table>
      @if (message()) {
        <p class="research-note" role="status">{{ message() }}</p>
      }
      @if (people().length < total()) {
        <button type="button" class="research-button" (click)="showMore()">Show more ({{ total() - people().length }} left)</button>
      }

      @if (confirming(); as person) {
        <app-dialog heading="Give a temporary password?" [dismissible]="busyId() === null" (closed)="confirming.set(null)">
          <p>
            {{ person.firstName }} {{ person.lastName }} ({{ person.email }}) will be signed out everywhere, their current password will
            stop working, and they must choose a new one at the next sign in. You will see the temporary password once.
          </p>
          <footer>
            <button type="button" class="research-button" (click)="confirming.set(null)">Cancel</button>
            <button type="button" class="research-button primary" [disabled]="busyId() !== null" (click)="issue(person)">
              Give a temporary password
            </button>
          </footer>
        </app-dialog>
      }
      @if (deleting(); as person) {
        <app-dialog heading="Delete this account?" [dismissible]="busyId() === null" (closed)="deleting.set(null)">
          <p>
            {{ person.firstName }} {{ person.lastName }} ({{ person.email }}) will be signed out everywhere and can no longer sign in.
            Nothing is erased: the account stays in this list with the state DELETED. The email becomes free, so it can register again.
          </p>
          <footer>
            <button type="button" class="research-button" (click)="deleting.set(null)">Cancel</button>
            <button type="button" class="research-button primary" [disabled]="busyId() !== null" (click)="remove(person)">
              Delete the account
            </button>
          </footer>
        </app-dialog>
      }
      @if (issued(); as result) {
        <app-dialog heading="Temporary password" (closed)="issued.set(null)">
          <p>Give this to {{ result.person.firstName }} {{ result.person.lastName }} yourself. It is shown only now and is not stored.</p>
          <p class="password" aria-label="The temporary password">
            <code>{{ result.password }}</code>
          </p>
          <footer>
            <button type="button" class="research-button" (click)="copy(result.password)">{{ copied() ? 'Copied' : 'Copy' }}</button>
            <button type="button" class="research-button primary" (click)="issued.set(null)">Done</button>
          </footer>
        </app-dialog>
      }
      <app-error-banner [message]="dialogError()" />
    </section>
  `,
  styles: `
    .filter {
      display: block;
      max-width: 320px;
      margin: 8px 0;
      font-size: 12px;
      color: var(--color-text-muted);
    }
    .filter input {
      display: block;
      width: 100%;
      height: 34px;
      margin-top: 4px;
      padding: 0 10px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-sunken);
      color: var(--color-text-strong);
    }
    .users-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 16px;
      font-size: 13px;
    }
    .users-table th,
    .users-table td {
      padding: 8px 10px;
      text-align: left;
      border-bottom: 1px solid var(--color-border-strong);
    }
    .users-table td button {
      margin-right: 6px;
    }
    .badge {
      display: inline-block;
      margin: 0 6px 4px 0;
      padding: 2px 8px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: 11px;
    }
    .research-button.danger {
      border-color: var(--color-danger-text);
      color: var(--color-danger-text);
    }
    .badge.warn {
      border-color: var(--color-danger-text);
      color: var(--color-danger-text);
    }
    .muted {
      color: var(--color-text-muted);
      font-size: 12px;
    }
    .password {
      padding: 14px;
      text-align: center;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-sunken);
    }
    .password code {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 1px;
      user-select: all;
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
export class AdminUsersComponent implements OnInit {
  private readonly service = inject(AdminAccountsService);

  readonly people = signal<AdminUserAccount[]>([]);
  readonly total = signal(0);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly dialogError = signal('');
  readonly message = signal('');
  readonly query = signal('');
  readonly busyId = signal<number | null>(null);
  readonly confirming = signal<AdminUserAccount | null>(null);
  readonly deleting = signal<AdminUserAccount | null>(null);
  readonly issued = signal<{ person: AdminUserAccount; password: string } | null>(null);
  readonly copied = signal(false);
  private page = 0;

  /** The loaded people that match the search box (name or email). */
  readonly visible = computed(() => {
    const text = this.query().trim().toLowerCase();
    return text
      ? this.people().filter((person) => `${person.firstName} ${person.lastName} ${person.email}`.toLowerCase().includes(text))
      : this.people();
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.page = 0;
    this.service.getUsers(0, PAGE_SIZE).subscribe({
      next: (page) => {
        this.people.set(page.accounts);
        this.total.set(page.total);
        this.isLoading.set(false);
      },
      error: (failure: unknown) => {
        this.isLoading.set(false);
        this.error.set(accountsErrorMessage(failure, 'The people could not be loaded.'));
      },
    });
  }

  showMore(): void {
    this.service.getUsers(this.page + 1, PAGE_SIZE).subscribe({
      next: (page) => {
        this.page += 1;
        this.people.update((people) => [...people, ...page.accounts]);
        this.total.set(page.total);
      },
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'More people could not be loaded.')),
    });
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** Unlock and the temporary password are for active people; an admin's password is set on the Admin accounts page. */
  canHelp(person: AdminUserAccount): boolean {
    return person.role === 'USER' && person.status === 'ACTIVE';
  }

  isPlain(person: AdminUserAccount): boolean {
    return !person.locked && !person.mustChangePassword && person.status === 'ACTIVE' && (person.hasRecoveryCode || person.role !== 'USER');
  }

  unlock(person: AdminUserAccount): void {
    this.message.set('');
    this.busyId.set(person.id);
    this.service.unlockUser(person.id).subscribe({
      next: (answer) => {
        this.busyId.set(null);
        this.message.set(
          answer.wasLocked ? `Unlocked ${person.email}. They can sign in now.` : `${person.email} was not locked, so nothing changed.`,
        );
        this.people.update((people) => people.map((one) => (one.id === person.id ? { ...one, locked: false } : one)));
      },
      error: (failure: unknown) => {
        this.busyId.set(null);
        this.message.set(accountsErrorMessage(failure, 'The sign in was not unlocked.'));
      },
    });
  }

  issue(person: AdminUserAccount): void {
    this.dialogError.set('');
    this.busyId.set(person.id);
    this.service.issueTemporaryPassword(person.id).subscribe({
      next: (answer) => {
        this.busyId.set(null);
        this.confirming.set(null);
        this.copied.set(false);
        this.issued.set({ person, password: answer.temporaryPassword });
        this.people.update((people) =>
          people.map((one) => (one.id === person.id ? { ...one, mustChangePassword: true, locked: false } : one)),
        );
      },
      error: (failure: unknown) => {
        this.busyId.set(null);
        this.confirming.set(null);
        this.dialogError.set(accountsErrorMessage(failure, 'The temporary password was not made.'));
      },
    });
  }

  remove(person: AdminUserAccount): void {
    this.dialogError.set('');
    this.message.set('');
    this.busyId.set(person.id);
    this.service.deleteUser(person.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.deleting.set(null);
        this.message.set(`Deleted the account of ${person.email}. The data is kept and the email can register again.`);
        this.people.update((people) =>
          people.map((one) => (one.id === person.id ? { ...one, status: 'DELETED', locked: false, mustChangePassword: false } : one)),
        );
      },
      error: (failure: unknown) => {
        this.busyId.set(null);
        this.deleting.set(null);
        this.dialogError.set(accountsErrorMessage(failure, 'The account was not deleted.'));
      },
    });
  }

  copy(password: string): void {
    void navigator.clipboard?.writeText(password).then(() => this.copied.set(true));
  }
}
