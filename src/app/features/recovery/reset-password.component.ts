import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PASSWORD_PATTERN } from '../../core/auth/account-form';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { RecoveryService } from '../../core/auth/recovery.service';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/** Opened from the emailed link (/reset-password?token=…): the person chooses a new password. */
@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [ErrorBannerComponent, RouterLink, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recovery-page.scss',
  template: `
    <main class="panel card">
      <a class="brand" routerLink="/login">Folio <b>Pro</b></a>
      <h1>Choose a new password</h1>
      @if (done()) {
        <p class="done" role="status">Your password was changed and you were signed out everywhere. Sign in with the new one.</p>
        <p class="back"><a routerLink="/login">Go to sign in</a></p>
      } @else if (!token) {
        <p class="form-error" role="alert">This link is incomplete. Open the link from the email again, or ask for a new one.</p>
        <p class="back"><a routerLink="/forgot-password">Ask for a new link</a></p>
      } @else {
        <p class="lead">8 to 72 characters, with a letter and a digit.</p>
        <form (submit)="save($event, password.value, confirm.value)" novalidate>
          <label for="new-password"
            >New password
            <app-password-field
              ><input
                #password
                id="new-password"
                name="newPassword"
                type="password"
                autocomplete="new-password"
                [attr.aria-invalid]="fieldError() ? 'true' : null"
            /></app-password-field>
            <span class="field-error" role="alert">{{ fieldError() }}</span>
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
          @if (linkProblem()) {
            <p class="back"><a routerLink="/forgot-password">Ask for a new link</a></p>
          }
          <button class="primary-button" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Change password' }}</button>
        </form>
      }
    </main>
  `,
})
export class ResetPasswordComponent {
  private readonly recovery = inject(RecoveryService);
  protected readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  readonly isSaving = signal(false);
  readonly done = signal(false);
  readonly error = signal('');
  readonly fieldError = signal('');
  readonly linkProblem = signal(false);

  save(event: Event, password: string, confirm: string): void {
    event.preventDefault();
    this.error.set('');
    this.fieldError.set('');
    if (password.length < 8 || password.length > 72 || !PASSWORD_PATTERN.test(password)) {
      this.fieldError.set('Use 8 to 72 characters, with a letter and a digit.');
      return;
    }
    if (password !== confirm) {
      this.error.set('The two passwords do not match.');
      return;
    }
    this.isSaving.set(true);
    this.recovery.resetPassword(this.token, password).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.done.set(true);
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.fieldError.set(fields['newPassword'] ?? '');
        this.linkProblem.set(!!fields['token']);
        this.error.set(fields['token'] ?? (fields['newPassword'] ? '' : accountsErrorMessage(failure, 'The password was not changed.')));
      },
    });
  }
}
