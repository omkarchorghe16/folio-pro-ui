import { LegalLinksComponent } from '../../shared/components/legal-links/legal-links.component';
import { RecoveryCodeComponent } from '../../shared/components/recovery-code/recovery-code.component';
import { SiteSettingsService } from '../../core/site/site-settings.service';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { CountryOption, RegistrationOptions, RegistrationRequest } from '../../core/auth/auth.models';
import { RegistrationService } from '../../core/auth/registration.service';
import { FORM_MESSAGES, NAME_PATTERN, PASSWORD_PATTERN, dateOfBirthValidator } from '../../core/auth/account-form';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value as string;
  const confirm = group.get('confirmPassword')?.value as string;
  return confirm && password !== confirm ? { mismatch: true } : null;
};

/**
 * Registration of a new person. The lists come from folio-accounts-api; the same rules are checked here for a quick
 * answer and again by the service, whose field messages are shown beside the fields.
 */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LegalLinksComponent, RecoveryCodeComponent, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly registration = inject(RegistrationService);
  private readonly router = inject(Router);
  private readonly site = inject(SiteSettingsService);

  readonly thisYear = new Date().getFullYear();
  readonly today = new Date().toISOString().slice(0, 10);

  readonly options = signal<RegistrationOptions | null>(null);
  readonly loadError = signal('');
  readonly submitError = signal('');
  readonly isSaving = signal(false);
  readonly isDone = signal(false);
  /** The code the service shows once, after the account is made. */
  readonly recoveryCode = signal('');
  readonly codeSaved = signal(false);
  /** False while the admin has closed registration. */
  readonly registrationOpen = signal(true);
  readonly submitted = signal(false);
  readonly serverErrors = signal<Record<string, string>>({});
  readonly industryIds = signal<number[]>([]);
  readonly riskTolerance = signal<number | null>(null);
  readonly riskCapacity = signal<number | null>(null);

  readonly form = this.formBuilder.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_PATTERN)]],
      lastName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_PATTERN)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', [Validators.required]],
      dateOfBirth: ['', [dateOfBirthValidator]],
      countryCode: ['', [Validators.required]],
      stateCode: [''],
      city: ['', [Validators.maxLength(80)]],
      address: ['', [Validators.maxLength(200)]],
      professionId: [''],
      annualIncome: this.formBuilder.control<number | null>(null, [Validators.min(0)]),
      retirementTargetAmount: this.formBuilder.control<number | null>(null, [Validators.min(0)]),
      retirementTargetYear: this.formBuilder.control<number | null>(null, [Validators.min(1900), Validators.max(2300)]),
      currentYearTarget: this.formBuilder.control<number | null>(null, [Validators.min(0)]),
      website: [''],
    },
    { validators: passwordsMatch },
  );

  private readonly countryCode = toSignal(this.form.controls.countryCode.valueChanges.pipe(startWith('')), { initialValue: '' });
  readonly country = computed<CountryOption | undefined>(() =>
    this.options()?.countries.find((candidate) => candidate.code === this.countryCode()),
  );
  readonly states = computed(() => this.country()?.states ?? []);
  readonly currency = computed(() => this.country()?.currencyCode ?? '');
  readonly industryCount = computed(() => this.industryIds().length);

  constructor() {
    this.loadOptions();
    this.site.ensureLoaded().subscribe((settings) => this.registrationOpen.set(settings.registrationOpen));
    this.form.valueChanges.subscribe(() => this.serverErrors.set({}));
    this.form.controls.countryCode.valueChanges.subscribe(() => this.updateStateRule());
  }

  loadOptions(): void {
    this.loadError.set('');
    this.registration.getOptions().subscribe({
      next: (options) => this.options.set(options),
      error: (failure: unknown) => this.loadError.set(accountsErrorMessage(failure, 'The registration form could not be loaded.')),
    });
  }

  /** The message to show under a field, or an empty text. A message from the service wins. */
  errorOf(name: string): string {
    const fromService = this.serverErrors()[name];
    if (fromService) {
      return fromService;
    }
    const control = this.form.get(name);
    const shows = !!control && (control.touched || this.submitted());
    const errors = control?.errors ?? (name === 'confirmPassword' ? this.form.errors : null);
    if (!shows || !errors) {
      return '';
    }
    const key = Object.keys(errors)[0];
    return FORM_MESSAGES[key] ?? 'Check this value';
  }

  isIndustryPicked(industryId: number): boolean {
    return this.industryIds().includes(industryId);
  }

  toggleIndustry(industryId: number): void {
    this.industryIds.update((picked) => (picked.includes(industryId) ? picked.filter((id) => id !== industryId) : [...picked, industryId]));
  }

  setRisk(kind: 'tolerance' | 'capacity', event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    (kind === 'tolerance' ? this.riskTolerance : this.riskCapacity).set(value);
  }

  clearRisk(kind: 'tolerance' | 'capacity'): void {
    (kind === 'tolerance' ? this.riskTolerance : this.riskCapacity).set(null);
  }

  registerAccount(): void {
    this.submitted.set(true);
    this.submitError.set('');
    if (this.form.invalid) {
      this.submitError.set('Some answers need your attention. They are marked below.');
      queueMicrotask(() => document.querySelector<HTMLElement>('[aria-invalid="true"], .section-error')?.focus());
      return;
    }
    this.isSaving.set(true);
    this.registration.registerAccount(this.toRequest()).subscribe({
      next: (account) => {
        this.isSaving.set(false);
        this.recoveryCode.set(account.recoveryCode);
        this.isDone.set(true);
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.serverErrors.set(fields);
        this.submitError.set(
          Object.keys(fields).length
            ? 'The service did not accept some answers. They are marked below.'
            : accountsErrorMessage(failure, 'Registration failed.'),
        );
      },
    });
  }

  continueToSignIn(): void {
    void this.router.navigateByUrl('/login');
  }

  private updateStateRule(): void {
    const state = this.form.controls.stateCode;
    state.setValue('');
    state.setValidators(this.states().length ? [Validators.required] : []);
    state.updateValueAndValidity();
  }

  private toRequest(): RegistrationRequest {
    const value = this.form.getRawValue();
    return {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      password: value.password,
      dateOfBirth: value.dateOfBirth || null,
      countryCode: value.countryCode,
      stateCode: value.stateCode || null,
      city: value.city.trim() || null,
      address: value.address.trim() || null,
      professionId: value.professionId ? Number(value.professionId) : null,
      annualIncome: value.annualIncome,
      riskTolerance: this.riskTolerance(),
      riskCapacity: this.riskCapacity(),
      retirementTargetAmount: value.retirementTargetAmount,
      retirementTargetYear: value.retirementTargetYear,
      currentYearTarget: value.currentYearTarget,
      industryIds: this.industryIds(),
      website: value.website,
    };
  }
}
