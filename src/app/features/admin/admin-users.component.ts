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
  templateUrl: './admin-users.component.html',
  styleUrl: './admin-users.component.scss',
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
