import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { RecoveryService } from '../../core/auth/recovery.service';

/** Asks for a password reset link. The page says the same thing for every address, so it never shows who has an account. */
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recovery-page.scss',
  template: `
    <main class="panel card">
      <a class="brand" routerLink="/login">Folio <b>Pro</b></a>
      <h1>Forgot your password?</h1>
      @if (sent()) {
        <p class="done" role="status">
          If an account uses that email, a link to choose a new password is on its way. It works once, for 60 minutes. Check your spam
          folder too.
        </p>
      } @else {
        <p class="lead">Enter the email of your account and we will send you a link to choose a new password.</p>
        <form (submit)="send($event, email.value)" novalidate>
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
              [attr.aria-invalid]="error() ? 'true' : null"
            />
          </label>
          @if (error()) {
            <p class="form-error" role="alert">{{ error() }}</p>
          }
          <button class="primary-button" type="submit" [disabled]="isSending()">{{ isSending() ? 'Sending…' : 'Send the link' }}</button>
        </form>
      }
      <p class="back"><a routerLink="/login">Back to sign in</a></p>
    </main>
  `,
})
export class ForgotPasswordComponent {
  private readonly recovery = inject(RecoveryService);

  readonly isSending = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  send(event: Event, email: string): void {
    event.preventDefault();
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      this.error.set('Enter a valid email address.');
      return;
    }
    this.error.set('');
    this.isSending.set(true);
    this.recovery.forgotPassword(address).subscribe({
      next: () => {
        this.isSending.set(false);
        this.sent.set(true);
      },
      error: (failure: unknown) => {
        this.isSending.set(false);
        this.error.set(accountsErrorMessage(failure, 'The link could not be sent.'));
      },
    });
  }
}
