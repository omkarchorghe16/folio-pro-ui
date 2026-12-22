import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { RecoveryService } from '../../core/auth/recovery.service';

/** Opened from the link sent to a new email address (/confirm-email?token=…): it confirms the change right away. */
@Component({
  selector: 'app-confirm-email',
  standalone: true,
  imports: [ErrorBannerComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recovery-page.scss',
  template: `
    <main class="panel card">
      <a class="brand" routerLink="/login">Folio <b>Pro</b></a>
      <h1>Confirm your new email</h1>
      @if (email()) {
        <p class="done" role="status">Done. Your account now uses {{ email() }}. Use it the next time you sign in.</p>
      } @else if (error()) {
        <app-error-banner [message]="error()" />
      } @else {
        <p class="lead" role="status">Confirming…</p>
      }
      <p class="back"><a routerLink="/login">Go to sign in</a></p>
    </main>
  `,
})
export class ConfirmEmailComponent implements OnInit {
  private readonly recovery = inject(RecoveryService);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  readonly email = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    if (!this.token) {
      this.error.set('This link is incomplete. Open the link from the email again.');
      return;
    }
    this.recovery.confirmEmail(this.token).subscribe({
      next: (result) => this.email.set(result.email),
      error: (failure: unknown) =>
        this.error.set(fieldErrors(failure)['token'] ?? accountsErrorMessage(failure, 'The email was not changed.')),
    });
  }
}
