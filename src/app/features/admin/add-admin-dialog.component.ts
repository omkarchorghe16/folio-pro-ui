import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { AdminAccount } from '../../core/auth/auth.models';

const USERNAME = /^[A-Za-z0-9._-]{3,40}$/;
const EMAIL = /^\S+@\S+\.\S+$/;

type Field = 'username' | 'firstName' | 'lastName' | 'email';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/**
 * Adds an admin from a popup, or (with `admin`) edits one. All four boxes are required and marked with a star. No password is typed:
 * a new admin gets an email with a link to choose their own.
 */
@Component({
  selector: 'app-add-admin-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="heading()" [dismissible]="!saving()" (closed)="closed.emit()">
      @if (admin()) {
        <p>Change the sign-in name, name or email. The new username works from the next sign in; their password stays.</p>
      } @else {
        <p>We email them their username and a link, valid 24 hours, to choose their own password. No password is sent or shown.</p>
      }
      <p class="required-note">Boxes marked <span class="required" aria-hidden="true">*</span> are required.</p>
      <form (submit)="save($event)" novalidate>
        <label
          >Username (used to sign in) <span class="required" aria-hidden="true">*</span>
          <input
            type="text"
            name="username"
            required
            aria-required="true"
            maxlength="40"
            autocomplete="off"
            autocapitalize="none"
            [value]="values().username"
            [attr.aria-invalid]="problem('username') ? 'true' : null"
            (input)="set('username', $event)"
          />
          <span class="field-error" role="alert">{{ problem('username') }}</span>
        </label>
        <label
          >First name <span class="required" aria-hidden="true">*</span>
          <input
            type="text"
            name="firstName"
            required
            aria-required="true"
            maxlength="60"
            autocomplete="off"
            [value]="values().firstName"
            [attr.aria-invalid]="problem('firstName') ? 'true' : null"
            (input)="set('firstName', $event)"
          />
          <span class="field-error" role="alert">{{ problem('firstName') }}</span>
        </label>
        <label
          >Last name <span class="required" aria-hidden="true">*</span>
          <input
            type="text"
            name="lastName"
            required
            aria-required="true"
            maxlength="60"
            autocomplete="off"
            [value]="values().lastName"
            [attr.aria-invalid]="problem('lastName') ? 'true' : null"
            (input)="set('lastName', $event)"
          />
          <span class="field-error" role="alert">{{ problem('lastName') }}</span>
        </label>
        <label
          >Email (where the link goes) <span class="required" aria-hidden="true">*</span>
          <input
            type="email"
            name="email"
            required
            aria-required="true"
            maxlength="254"
            autocomplete="off"
            autocapitalize="none"
            [value]="values().email"
            [attr.aria-invalid]="problem('email') ? 'true' : null"
            (input)="set('email', $event)"
          />
          <span class="field-error" role="alert">{{ problem('email') }}</span>
        </label>
        <app-error-banner [message]="error()" />
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">
            {{ saving() ? (admin() ? 'Saving…' : 'Adding…') : admin() ? 'Save changes' : 'Add admin and send the email' }}
          </button>
        </footer>
      </form>
    </app-dialog>
  `,
  styles: `
    label {
      display: block;
      margin: 0 0 10px;
      font-size: 12px;
      color: var(--c-94a1b7);
    }
    input {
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
    input[aria-invalid='true'] {
      border-color: var(--color-danger-text);
    }
    input:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
    .required {
      color: var(--color-danger-text);
    }
    .required-note {
      margin: 0 0 10px;
      color: var(--color-text-muted);
      font-size: 12px;
    }
    .field-error {
      display: block;
      min-height: 14px;
      margin-top: 2px;
      color: var(--color-danger-text);
      font-size: 12px;
    }
  `,
})
export class AddAdminDialogComponent implements OnInit {
  readonly closed = output<void>();
  readonly added = output<AdminAccount>();
  /** Set to edit this admin instead of adding one. */
  readonly admin = input<AdminAccount | null>(null);
  readonly updated = output<AdminAccount>();
  readonly heading = computed(() => (this.admin() ? `Edit ${this.admin()!.username}` : 'Add an admin'));

  readonly values = signal<Record<Field, string>>({ username: '', firstName: '', lastName: '', email: '' });
  readonly problems = signal<Partial<Record<Field, string>>>({});
  readonly error = signal('');
  readonly saving = signal(false);

  private readonly service = inject(AdminAccountsService);

  ngOnInit(): void {
    const admin = this.admin();
    if (admin) {
      this.values.set({ username: admin.username, firstName: admin.firstName, lastName: admin.lastName, email: admin.email });
    }
  }

  problem(field: Field): string {
    return this.problems()[field] ?? '';
  }

  set(field: Field, event: Event): void {
    this.values.update((values) => ({ ...values, [field]: (event.target as HTMLInputElement).value }));
    this.problems.update(({ [field]: _removed, ...rest }) => rest);
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const { username, firstName, lastName, email } = this.trimmed();
    const problems: Partial<Record<Field, string>> = {};
    if (!USERNAME.test(username)) {
      problems.username = 'Use 3 to 40 letters, digits, dots, dashes or underscores.';
    }
    if (!firstName) {
      problems.firstName = 'Enter the first name.';
    }
    if (!lastName) {
      problems.lastName = 'Enter the last name.';
    }
    if (!EMAIL.test(email)) {
      problems.email = 'Enter a valid email address.';
    }
    this.problems.set(problems);
    if (Object.keys(problems).length) {
      this.error.set('Fill in every box marked * before saving.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    const existing = this.admin();
    const call = existing
      ? this.service.updateAdmin(existing.id, { username, firstName, lastName, email })
      : this.service.createAdmin({ username, firstName, lastName, email });
    call.subscribe({
      next: (saved) => (existing ? this.updated.emit(saved) : this.added.emit(saved)),
      error: (failure: unknown) => {
        this.saving.set(false);
        const fields = fieldErrors(failure);
        this.problems.set(fields as Partial<Record<Field, string>>);
        const what = existing ? 'The changes were not saved.' : 'The admin was not added.';
        this.error.set(
          Object.keys(fields).length
            ? `${what} See the marked boxes.`
            : accountsErrorMessage(failure, existing ? 'The admin could not be changed.' : 'The admin could not be added.'),
        );
      },
    });
  }

  requestClose(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }

  private trimmed(): Record<Field, string> {
    const { username, firstName, lastName, email } = this.values();
    return { username: username.trim(), firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim() };
  }
}
