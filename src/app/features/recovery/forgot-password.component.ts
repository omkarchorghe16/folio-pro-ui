import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PASSWORD_PATTERN } from '../../core/auth/account-form';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { RecoveryService } from '../../core/auth/recovery.service';
import { RecoveryCodeComponent } from '../../shared/components/recovery-code/recovery-code.component';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/**
 * Chooses a new password with the recovery code shown at registration: email, code and the new password. No email is sent.
 * The code works once; the page then shows the new code, which the person must save before leaving.
 */
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ErrorBannerComponent, RouterLink, RecoveryCodeComponent, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recovery-page.scss',
  template: `
    <main class="panel card">
      <a class="brand" routerLink="/login">Folio <b>Pro</b></a>
      <h1>Forgot your password?</h1>
      @if (newCode()) {
        <p class="done" role="status">Your password was changed and you were signed out everywhere.</p>
        <app-recovery-code heading="Your new recovery code" [code]="newCode()" (confirmed)="codeSaved.set($event)" />
        <button class="primary-button continue" type="button" [disabled]="!codeSaved()" (click)="goToSignIn()">Go to sign in</button>
      } @else {
        <p class="lead">Enter your email, the recovery code you saved when you registered, and a new password. No email is sent.</p>
        <form (submit)="reset($event, email.value, code.value, password.value, confirm.value)" novalidate>
          <label for="email"
            >Email
            <input
              #email
              id="email"
              name="email"
              type="email"
              autocomplete="email"
              autocapitalize="none"
              spellcheck="false"
              placeholder="you@example.com"
              [attr.aria-invalid]="fieldErrorOf('email') ? 'true' : null"
            />
            <span class="field-error" role="alert">{{ fieldErrorOf('email') }}</span>
          </label>
          <label for="recovery-code"
            >Recovery code
            <input
              #code
              id="recovery-code"
              name="recoveryCode"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              placeholder="K7QD-M2XP-9TBH-4WVE"
              [attr.aria-invalid]="fieldErrorOf('recoveryCode') ? 'true' : null"
            />
            <span class="field-error" role="alert">{{ fieldErrorOf('recoveryCode') }}</span>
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
            <span class="field-error" role="alert">{{
              fieldErrorOf('newPassword') || 'Use 8 to 72 characters, with a letter and a digit.'
            }}</span>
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
          <button class="primary-button" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Changing…' : 'Change password' }}</button>
        </form>
        <p class="back">No recovery code? Ask the administrator to give you a temporary password.</p>
      }
      <p class="back"><a routerLink="/login">Back to sign in</a></p>
    </main>
  `,
})
export class ForgotPasswordComponent {
  private readonly recovery = inject(RecoveryService);
  private readonly router = inject(Router);

  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});
  /** The new recovery code the service answers; shown once. */
  readonly newCode = signal('');
  readonly codeSaved = signal(false);

  fieldErrorOf(name: string): string {
    return this.fieldErrors()[name] ?? '';
  }

  reset(event: Event, email: string, code: string, password: string, confirm: string): void {
    event.preventDefault();
    this.error.set('');
    const problems: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      problems['email'] = 'Enter a valid email address.';
    }
    if (!code.trim()) {
      problems['recoveryCode'] = 'Enter your recovery code.';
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
    this.recovery.resetWithCode(email.trim(), code.trim(), password).subscribe({
      next: (answer) => {
        this.isSaving.set(false);
        this.newCode.set(answer.recoveryCode);
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.fieldErrors.set(fields);
        this.error.set(Object.keys(fields).length ? '' : accountsErrorMessage(failure, 'The password was not changed.'));
      },
    });
  }

  goToSignIn(): void {
    void this.router.navigateByUrl('/login');
  }
}
