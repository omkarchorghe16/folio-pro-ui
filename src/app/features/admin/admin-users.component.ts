import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminUserAccount } from '../../core/auth/auth.models';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

const PAGE_SIZES = [10, 20, 50];
const SEARCH_DELAY_MILLISECONDS = 300;

/**
 * Admin page section: everyone who registered, with who is locked out, who has no recovery code and who still has a temporary
 * password. The admin can open a locked sign in and, for someone who lost both the password and the recovery code, give a
 * temporary password (shown once, to hand over). No email is involved.
 */
@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [AppDatePipe, BadgeComponent, DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-users">
      <h2 id="group-users">People</h2>
      <p class="research-note">
        Everyone who registered, newest first, a page at a time; find a person by name or email. <strong>Delete</strong> closes an account
        but keeps its data (the state becomes DELETED) and frees the email. <strong>Unlock</strong> lets a person try again at once after
        too many wrong passwords or recovery codes. <strong>Temporary password</strong> is for someone who lost both the password and the
        recovery code: you hand the password over yourself and they must choose their own at the next sign in.
      </p>
      @if (error()) {
        <p class="research-error" role="alert">
          {{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button>
        </p>
      }
      <label class="filter"
        >Find a person
        <input type="search" placeholder="Name or email" autocomplete="off" (input)="search($event)" />
      </label>
      <div class="table-wrap" tabindex="0" role="group" aria-label="People who registered table">
        <table class="users-table">
          <caption class="visually-hidden">
            People who registered
          </caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Registered</th>
              <th scope="col">Needs attention</th>
              <th scope="col">Status</th>
              <th scope="col">Help</th>
            </tr>
          </thead>
          <tbody>
            @for (person of people(); track person.id) {
              <tr>
                <th scope="row">{{ person.firstName }} {{ person.lastName }}</th>
                <td>{{ person.email }}</td>
                <td>{{ person.createdAt | appDate }}</td>
                <td>
                  @if (person.mustChangePassword) {
                    <app-badge tone="warning">Temporary password waiting</app-badge>
                  }
                  @if (person.role === 'USER' && !person.hasRecoveryCode) {
                    <app-badge tone="warning">No recovery code</app-badge>
                  }
                  @if (isPlain(person)) {
                    —
                  }
                </td>
                <td>
                  <app-badge [tone]="statusOf(person).tone">{{ statusOf(person).label }}</app-badge>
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
                <td colspan="6">{{ isLoading() ? 'Loading…' : 'No one found.' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (message()) {
        <p class="research-note" role="status">{{ message() }}</p>
      }
      <nav class="pager" aria-label="Pages of people">
        <span role="status">{{ rangeText() }}</span>
        <label
          >Per page
          <select (change)="setSize($event)">
            @for (option of pageSizes; track option) {
              <option [value]="option" [selected]="option === size()">{{ option }}</option>
            }
          </select>
        </label>
        <button type="button" class="research-button" [disabled]="page() === 0 || isLoading()" (click)="goTo(page() - 1)">Previous</button>
        <span>Page {{ page() + 1 }} of {{ pageCount() }}</span>
        <button type="button" class="research-button" [disabled]="page() + 1 >= pageCount() || isLoading()" (click)="goTo(page() + 1)">
          Next
        </button>
      </nav>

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
    .research-button.danger {
      border-color: var(--color-danger-text);
      color: var(--color-danger-text);
    }
    .pager {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin: 8px 0 16px;
      font-size: 13px;
    }
    .pager select {
      margin-left: 6px;
      height: 30px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-sunken);
      color: var(--color-text-strong);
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
  /** What the search box holds; the list asks the service for it, so it finds people on every page. */
  readonly query = signal('');
  readonly page = signal(0);
  readonly size = signal(20);
  readonly pageSizes = PAGE_SIZES;
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  readonly rangeText = computed(() => {
    if (!this.total()) {
      return this.query().trim() ? 'No one matches.' : 'No one yet.';
    }
    const first = this.page() * this.size() + 1;
    return `Showing ${first}–${Math.min(this.total(), first + this.people().length - 1)} of ${this.total()}`;
  });
  private readonly searches = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);
  readonly busyId = signal<number | null>(null);
  readonly confirming = signal<AdminUserAccount | null>(null);
  readonly deleting = signal<AdminUserAccount | null>(null);
  readonly issued = signal<{ person: AdminUserAccount; password: string } | null>(null);
  readonly copied = signal(false);
  ngOnInit(): void {
    this.searches.pipe(debounceTime(SEARCH_DELAY_MILLISECONDS), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.page.set(0);
      this.load();
    });
    this.load();
  }

  /** Reads the page asked for (and the search text) from the service. */
  load(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.service.getUsers(this.page(), this.size(), this.query()).subscribe({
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

  /** Typing in the search box: waits a moment after the last key, then starts again from the first page. */
  search(event: Event): void {
    this.query.set(this.value(event));
    this.searches.next();
  }

  goTo(page: number): void {
    this.page.set(Math.max(0, Math.min(page, this.pageCount() - 1)));
    this.load();
  }

  setSize(event: Event): void {
    this.size.set(Number(this.value(event)));
    this.page.set(0);
    this.load();
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** Unlock and the temporary password are for active people; an admin's password is set on the Admin accounts page. */
  canHelp(person: AdminUserAccount): boolean {
    return person.role === 'USER' && person.status === 'ACTIVE';
  }

  /** True when nothing needs the admin's attention (no temporary password waiting, no missing recovery code). */
  isPlain(person: AdminUserAccount): boolean {
    return !person.mustChangePassword && (person.hasRecoveryCode || person.role !== 'USER' || person.status !== 'ACTIVE');
  }

  /** The one status of the account: locked out, deleted, switched off, or active. */
  statusOf(person: AdminUserAccount): { label: string; tone: 'positive' | 'negative' | 'warning' | 'neutral' } {
    if (person.status === 'DELETED') {
      return { label: 'Deleted', tone: 'neutral' };
    }
    if (person.status === 'DISABLED') {
      return { label: 'Switched off', tone: 'warning' };
    }
    return person.locked ? { label: 'Locked', tone: 'negative' } : { label: 'Active', tone: 'positive' };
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
