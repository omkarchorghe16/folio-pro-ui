import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { ProfileService } from '../../core/auth/profile.service';
import { RecoveryCodeComponent } from '../../shared/components/recovery-code/recovery-code.component';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/**
 * Profile page section: the recovery code that resets a forgotten password without email. The person types their password to
 * make a new code; the old one stops working. The code is shown once, with Copy and Download.
 */
@Component({
  selector: 'app-profile-recovery',
  standalone: true,
  imports: [ErrorBannerComponent, ReactiveFormsModule, RecoveryCodeComponent, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './profile-security.component.scss',
  template: `
    <section class="card panel-block" aria-labelledby="recovery-card-heading">
      <h2 id="recovery-card-heading">Recovery code</h2>
      @if (!hasCode() && !newCode()) {
        <p class="form-error" role="status">
          You have no recovery code yet. Make one now: without it you cannot reset a forgotten password yourself.
        </p>
      } @else {
        <p class="note">
          The recovery code lets you choose a new password if you forget it. We keep only a scrambled copy, so we cannot show it again. Lost
          it? Make a new one: the old code stops working.
        </p>
      }
      @if (newCode()) {
        <app-recovery-code heading="Your new recovery code" [code]="newCode()" (confirmed)="saved.set($event)" />
        @if (saved()) {
          <button type="button" class="research-button" (click)="close()">Done</button>
        }
      } @else {
        <form [formGroup]="form" (ngSubmit)="make()" novalidate>
          <label
            >Your password
            <app-password-field
              ><input
                type="password"
                formControlName="currentPassword"
                autocomplete="current-password"
                [attr.aria-invalid]="problem() ? 'true' : null"
            /></app-password-field>
            <span class="field-error" role="alert">{{ problem() }}</span>
          </label>
          @if (error()) {
            <app-error-banner [message]="error()" />
          }
          <button type="submit" class="primary-button" [disabled]="isSaving()">
            {{ isSaving() ? 'Making…' : hasCode() ? 'Make a new recovery code' : 'Make my recovery code' }}
          </button>
        </form>
      }
    </section>
  `,
})
export class ProfileRecoveryComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly profileService = inject(ProfileService);

  /** False for an account made before recovery codes existed. */
  readonly hasCode = input(true);
  /** Tells the page that the account has a code now. */
  readonly made = output<void>();

  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly problem = signal('');
  readonly newCode = signal('');
  readonly saved = signal(false);

  readonly form = this.formBuilder.group({ currentPassword: ['', [Validators.required, Validators.maxLength(72)]] });

  make(): void {
    this.error.set('');
    this.problem.set('');
    if (this.form.invalid) {
      this.problem.set('Enter your password.');
      return;
    }
    this.isSaving.set(true);
    this.profileService.createRecoveryCode(this.form.getRawValue().currentPassword).subscribe({
      next: (answer) => {
        this.isSaving.set(false);
        this.form.reset();
        this.saved.set(false);
        this.newCode.set(answer.recoveryCode);
        this.made.emit();
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.problem.set(fields['currentPassword'] ?? '');
        this.error.set(fields['currentPassword'] ? '' : accountsErrorMessage(failure, 'The recovery code was not made.'));
      },
    });
  }

  close(): void {
    this.newCode.set('');
  }
}
