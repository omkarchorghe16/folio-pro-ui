import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { ProfileService } from '../../core/auth/profile.service';

/** Profile page section: change the email. A link goes to the new address; the address changes when it is opened. */
@Component({
  selector: 'app-profile-email',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-email.component.html',
  styleUrl: './profile-security.component.scss',
})
export class ProfileEmailComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly profileService = inject(ProfileService);

  /** The address in use now. */
  readonly currentEmail = input('');

  readonly isSaving = signal(false);
  readonly submitted = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly serverErrors = signal<Record<string, string>>({});

  readonly form = this.formBuilder.group({
    newEmail: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.serverErrors.set({}));
  }

  errorOf(name: 'newEmail' | 'password'): string {
    const fromService = this.serverErrors()[name];
    if (fromService) {
      return fromService;
    }
    const control = this.form.controls[name];
    if (!control.errors || !(control.touched || this.submitted())) {
      return '';
    }
    const key = Object.keys(control.errors)[0];
    return (
      ({ required: 'This is required', email: 'Enter a valid email address', maxlength: 'This is too long' } as Record<string, string>)[
        key
      ] ?? 'Check this value'
    );
  }

  requestChange(): void {
    this.submitted.set(true);
    this.message.set('');
    this.error.set('');
    if (this.form.invalid) {
      this.error.set('Some answers need your attention. They are marked below.');
      return;
    }
    const { newEmail, password } = this.form.getRawValue();
    this.isSaving.set(true);
    this.profileService.requestEmailChange(newEmail.trim(), password).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.submitted.set(false);
        this.form.reset();
        this.message.set(
          `We sent a link to ${newEmail.trim()}. Open it within 24 hours to finish. Until then you keep using ${this.currentEmail()}.`,
        );
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.serverErrors.set(fields);
        this.error.set(
          Object.keys(fields).length
            ? 'The email was not changed. See the marked fields.'
            : accountsErrorMessage(failure, 'The email was not changed.'),
        );
      },
    });
  }
}
