import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { ProfileService } from '../../core/auth/profile.service';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/**
 * Profile page section: change the email. The password is checked and the address changes at once: no email is sent, so the
 * address is only the sign-in name and is not verified.
 */
@Component({
  selector: 'app-profile-email',
  standalone: true,
  imports: [ReactiveFormsModule, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-email.component.html',
  styleUrl: './profile-security.component.scss',
})
export class ProfileEmailComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly profileService = inject(ProfileService);

  /** The address in use now. */
  readonly currentEmail = input('');
  /** Tells the page the address now in use. */
  readonly changed = output<string>();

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
    this.profileService.changeEmail(newEmail.trim(), password).subscribe({
      next: (answer) => {
        this.isSaving.set(false);
        this.submitted.set(false);
        this.form.reset();
        this.message.set(`Your email is now ${answer.email}. Use it the next time you sign in.`);
        this.changed.emit(answer.email);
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
