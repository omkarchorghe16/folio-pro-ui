import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, startWith } from 'rxjs';
import { FORM_MESSAGES, NAME_PATTERN, dateOfBirthValidator } from '../../core/auth/account-form';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { Account, CountryOption, ProfileUpdate, RegistrationOptions } from '../../core/auth/auth.models';
import { UserInitial } from '../../core/auth/user-initial';
import { ProfileService } from '../../core/auth/profile.service';
import { RegistrationService } from '../../core/auth/registration.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ProfileEmailComponent } from './profile-email.component';
import { ProfileRecoveryComponent } from './profile-recovery.component';
import { ProfileSecurityComponent } from './profile-security.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { numberLocale } from '../../core/preferences/display-format';

/**
 * Profile page: what the account holds (read from folio-accounts-api), an Edit form that follows the registration rules,
 * a password change, and the sign-ins and activity of the account. Missing values show as "—".
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [AppDatePipe, ProfileEmailComponent, ProfileRecoveryComponent, ProfileSecurityComponent, ReactiveFormsModule, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly profileService = inject(ProfileService);
  private readonly userInitial = inject(UserInitial);
  private readonly registrationService = inject(RegistrationService);

  readonly thisYear = new Date().getFullYear();
  readonly today = new Date().toISOString().slice(0, 10);

  readonly account = signal<Account | null>(null);
  readonly options = signal<RegistrationOptions | null>(null);
  readonly loadError = signal('');
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  readonly submitted = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');
  readonly serverErrors = signal<Record<string, string>>({});
  readonly industryIds = signal<number[]>([]);
  readonly riskTolerance = signal<number | null>(null);
  readonly riskCapacity = signal<number | null>(null);

  readonly form = this.formBuilder.group({
    firstName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_PATTERN)]],
    lastName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_PATTERN)]],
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
  });

  private readonly countryCode = toSignal(this.form.controls.countryCode.valueChanges.pipe(startWith('')), { initialValue: '' });
  readonly country = computed<CountryOption | undefined>(() =>
    this.options()?.countries.find((candidate) => candidate.code === this.countryCode()),
  );
  readonly states = computed(() => this.country()?.states ?? []);
  readonly currency = computed(() => this.country()?.currencyCode ?? this.account()?.currencyCode ?? '');
  readonly initials = computed(() => {
    const account = this.account();
    return account ? `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase() : '';
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.serverErrors.set({}));
    this.form.controls.countryCode.valueChanges.subscribe(() => this.updateStateRule());
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadError.set('');
    forkJoin({ account: this.profileService.getProfile(), options: this.registrationService.getOptions() }).subscribe({
      next: ({ account, options }) => {
        this.account.set(account);
        this.options.set(options);
      },
      error: (failure: unknown) => this.loadError.set(accountsErrorMessage(failure, 'The profile could not be loaded.')),
    });
  }

  /** Amounts in the account's currency, or "—" when not given. */
  money(value: number | null, currencyCode: string): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return new Intl.NumberFormat(numberLocale(currencyCode === 'INR'), {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 0,
    }).format(value);
  }

  text(value: string | number | null | undefined): string {
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  location(account: Account): string {
    const parts = [account.city, account.stateName, account.countryName].filter((part): part is string => !!part);
    return parts.join(', ');
  }

  riskText(value: number | null): string {
    return value === null ? '—' : `${value} / 100`;
  }

  /** The email was changed at once: show it, and keep the rest of the account as it was. */
  onEmailChanged(email: string): void {
    this.account.update((account) => (account ? { ...account, email } : account));
  }

  /** A new recovery code was made, so the account now has one. */
  onRecoveryCodeMade(): void {
    this.account.update((account) => (account ? { ...account, hasRecoveryCode: true } : account));
  }

  startEdit(): void {
    const account = this.account();
    if (!account) {
      return;
    }
    this.form.reset({
      firstName: account.firstName,
      lastName: account.lastName,
      dateOfBirth: account.dateOfBirth ?? '',
      countryCode: account.countryCode,
      stateCode: account.stateCode ?? '',
      city: account.city ?? '',
      address: account.address ?? '',
      professionId: account.profession ? String(account.profession.id) : '',
      annualIncome: account.annualIncome,
      retirementTargetAmount: account.retirementTargetAmount,
      retirementTargetYear: account.retirementTargetYear,
      currentYearTarget: account.currentYearTarget,
    });
    this.updateStateRule(account.stateCode ?? '');
    this.industryIds.set(account.investmentFocus.map((industry) => industry.industryId));
    this.riskTolerance.set(account.riskTolerance);
    this.riskCapacity.set(account.riskCapacity);
    this.submitted.set(false);
    this.saveError.set('');
    this.savedMessage.set('');
    this.serverErrors.set({});
    this.isEditing.set(true);
  }

  cancelEdit(): void {
    this.isEditing.set(false);
  }

  errorOf(name: string): string {
    const fromService = this.serverErrors()[name];
    if (fromService) {
      return fromService;
    }
    const control = this.form.get(name);
    if (!control || !(control.touched || this.submitted()) || !control.errors) {
      return '';
    }
    return FORM_MESSAGES[Object.keys(control.errors)[0]] ?? 'Check this value';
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

  save(): void {
    this.submitted.set(true);
    this.saveError.set('');
    if (this.form.invalid) {
      this.saveError.set('Some answers need your attention. They are marked below.');
      return;
    }
    this.isSaving.set(true);
    this.profileService.updateProfile(this.toUpdate()).subscribe({
      next: (account) => {
        this.isSaving.set(false);
        this.account.set(account);
        this.userInitial.setFirstName(account.firstName);
        this.isEditing.set(false);
        this.savedMessage.set('Your profile was saved.');
      },
      error: (failure: unknown) => {
        this.isSaving.set(false);
        const fields = fieldErrors(failure);
        this.serverErrors.set(fields);
        this.saveError.set(
          Object.keys(fields).length
            ? 'The service did not accept some answers. They are marked below.'
            : accountsErrorMessage(failure, 'Your profile could not be saved.'),
        );
      },
    });
  }

  private updateStateRule(keep = ''): void {
    const state = this.form.controls.stateCode;
    state.setValue(keep);
    state.setValidators(this.states().length ? [Validators.required] : []);
    state.updateValueAndValidity();
  }

  private toUpdate(): ProfileUpdate {
    const value = this.form.getRawValue();
    return {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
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
    };
  }
}
