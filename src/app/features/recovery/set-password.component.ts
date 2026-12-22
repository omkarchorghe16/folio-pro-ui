import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PASSWORD_PATTERN } from '../../core/auth/account-form';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { ProfileService } from '../../core/auth/profile.service';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/**
 * Shown instead of every other page after an admin gave the person a temporary password: they choose their own before they
 * can go on. The temporary password is the "current" one here.
 */
@Component({
  selector: 'app-set-password',
  standalone: true,
  imports: [ErrorBannerComponent, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recovery-page.scss',
  template: `
    <main class="panel card">
      <span class="brand">Folio <b>Pro</b></span>
      <h1>Choose your own password</h1>
      <p class="lead">
        An administrator gave you a temporary password. Enter it, then choose a password only you know. 8 to 72 characters, with a letter
        and a digit.
      </p>
      <form (submit)="save($event, current.value, password.value, confirm.value)" novalidate>
        <label for="current-password"
          >Temporary password
          <app-password-field
            ><input
              #current
              id="current-password"
              name="currentPassword"
              type="password"
              autocomplete="current-password"
              [attr.aria-invalid]="fieldErrorOf('currentPassword') ? 'true' : null"
          /></app-password-field>
          <span class="field-error" role="alert">{{ fieldErrorOf('currentPassword') }}</span>
        </label>
        <label for="new-password"
          >New password
          <app-password-field
            ><input
              #password
              id="new-password"
              name="newPassword"
              type="password"
              autocomplete="new-password"
              [attr.aria-invalid]="fieldErrorOf('newPassword') ? 'true' : null"
          /></app-password-field>
          <span class="field-error" role="alert">{{ fieldErrorOf('newPassword') }}</span>
        </label>
        <label for="confirm-password"
          >Confirm new password
          <app-password-field
            ><input #confirm id="confirm-password" name="confirmPassword" type="password" autocomplete="new-password"
          /></app-password-field>
        </label>
        @if (error()) {
          <app-error-banner [message]="error()" />
        }
        <button class="primary-button" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save my password' }}</button>
      </form>
      <p class="back"><button type="button" class="link-button" (click)="signOut()">Sign out</button></p>
    </main>
  `,
})
export class SetPasswordComponent {
  private readonly profile = inject(ProfileService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly preferences = inject(PreferencesService);

  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});

  fieldErrorOf(name: string): string {
    return this.fieldErrors()[name] ?? '';
  }

  save(event: Event, current: string, password: string, confirm: string): void {
    event.preventDefault();
    this.error.set('');
    const problems: Record<string, string> = {};
    if (!current) {
      problems['currentPassword'] = 'Enter the temporary password.';
    }
    if (password.length < 8 || password.length > 72 || !PASSWORD_PATTERN.test(password)) {
      problems['newPassword'] = 'Use 8 to 72 characters, with a letter and a digit.';
    } else if (password !== confirm) {
      problems['newPassword'] = 'The two passwords do not match.';
    }
    this.fieldErrors.set(problems);
    if (Object.keys(problems).length) {
      return;
    }
    this.isSaving.set(true);
    this.profile.changePassword(current, password).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.auth.passwordChanged();
        void this.router.navigateByUrl(this.preferences.startRoute(this.auth.isAdmin()));
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.fieldErrors.set(fields);
        this.error.set(Object.keys(fields).length ? '' : accountsErrorMessage(failure, 'The password was not changed.'));
      },
    });
  }

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
