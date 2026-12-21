import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { PASSWORD_PATTERN } from '../../core/auth/account-form';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { ProfileService } from '../../core/auth/profile.service';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const confirm = group.get('confirmPassword')?.value as string;
  return confirm && group.get('newPassword')?.value !== confirm ? { mismatch: true } : null;
};

/** Profile page section: change the password. The service ends every other sign-in of the account when it works. */
@Component({
  selector: 'app-profile-security',
  standalone: true,
  imports: [ReactiveFormsModule, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-security.component.html',
  styleUrl: './profile-security.component.scss',
})
export class ProfileSecurityComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly profileService = inject(ProfileService);

  readonly isSaving = signal(false);
  readonly submitted = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly serverErrors = signal<Record<string, string>>({});

  readonly form = this.formBuilder.group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(72)]],
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  constructor() {
    this.form.valueChanges.subscribe(() => this.serverErrors.set({}));
  }

  errorOf(name: 'currentPassword' | 'newPassword' | 'confirmPassword'): string {
    const fromService = this.serverErrors()[name];
    if (fromService) {
      return fromService;
    }
    const control = this.form.controls[name];
    const errors = control.errors ?? (name === 'confirmPassword' ? this.form.errors : null);
    if (!errors || !(control.touched || this.submitted())) {
      return '';
    }
    const key = Object.keys(errors)[0];
    return (
      (
        {
          required: 'This is required',
          minlength: 'Use at least 8 characters',
          maxlength: 'Use at most 72 characters',
          pattern: 'Use at least one letter and one digit',
          mismatch: 'The passwords do not match',
        } as Record<string, string>
      )[key] ?? 'Check this value'
    );
  }

  changePassword(): void {
    this.submitted.set(true);
    this.message.set('');
    this.error.set('');
    if (this.form.invalid) {
      this.error.set('Some answers need your attention. They are marked below.');
      return;
    }
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.isSaving.set(true);
    this.profileService.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.submitted.set(false);
        this.form.reset();
        this.message.set('Your password was changed. Your other sign-ins were ended.');
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.serverErrors.set(fields);
        this.error.set(
          Object.keys(fields).length
            ? 'The password was not changed. See the marked fields.'
            : accountsErrorMessage(failure, 'The password was not changed.'),
        );
      },
    });
  }
}
