import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { RegistrationOptions } from '../../core/auth/auth.models';
import { RegistrationService } from '../../core/auth/registration.service';
import { RegisterComponent } from './register.component';

const OPTIONS: RegistrationOptions = {
  professions: [{ id: 1, name: 'Teacher' }],
  countries: [
    { code: 'US', name: 'United States', currencyCode: 'USD', states: [{ code: 'CA', name: 'California' }] },
    { code: 'GB', name: 'United Kingdom', currencyCode: 'GBP', states: [] },
  ],
  sectors: [
    {
      id: 1,
      name: 'Technology',
      industries: [
        { id: 11, name: 'Software' },
        { id: 12, name: 'Chips' },
      ],
    },
  ],
};

describe('RegisterComponent', () => {
  let fixture: ComponentFixture<RegisterComponent>;
  let component: RegisterComponent;
  let registerAccount: ReturnType<typeof vi.fn>;

  function setUp(options: Observable<RegistrationOptions> = of(OPTIONS), answer: Observable<unknown> = of({ id: 1 })): void {
    registerAccount = vi.fn().mockReturnValue(answer);
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideRouter([]), { provide: RegistrationService, useValue: { getOptions: () => options, registerAccount } }],
    });
    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillValid(country = 'GB'): void {
    component.form.patchValue({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      password: 'Sunrise2026',
      confirmPassword: 'Sunrise2026',
      dateOfBirth: '1990-05-17',
      countryCode: country,
    });
    component.toggleIndustry(11);
  }

  it('shows the form once the lists load', () => {
    setUp();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Software');
  });

  it('shows a message and a retry when the lists cannot load', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('does not send an incomplete form and says what is missing', () => {
    setUp();
    component.registerAccount();
    fixture.detectChanges();
    expect(registerAccount).not.toHaveBeenCalled();
    expect(component.errorOf('firstName')).toBe('This is required');
    expect(component.submitError()).toContain('need your attention');
  });

  it('asks for a state only for a country that has a state list', () => {
    setUp();
    component.form.controls.countryCode.setValue('US');
    expect(component.states().length).toBe(1);
    expect(component.form.controls.stateCode.hasError('required')).toBe(true);
    component.form.controls.countryCode.setValue('GB');
    expect(component.states()).toEqual([]);
    expect(component.form.controls.stateCode.valid).toBe(true);
  });

  it('checks the password rules and the confirmation', () => {
    setUp();
    component.form.patchValue({ password: 'short', confirmPassword: 'other' });
    component.form.markAllAsTouched();
    expect(component.errorOf('password')).not.toBe('');
    expect(component.errorOf('confirmPassword')).toBe('The passwords do not match');
    component.form.patchValue({ password: 'lettersonly', confirmPassword: 'lettersonly' });
    expect(component.form.controls.password.hasError('pattern')).toBe(true);
  });

  it('rejects an under-age or future date of birth', () => {
    setUp();
    const year = new Date().getFullYear();
    component.form.controls.dateOfBirth.setValue(`${year - 10}-01-01`);
    expect(component.form.controls.dateOfBirth.hasError('underAge')).toBe(true);
    component.form.controls.dateOfBirth.setValue(`${year + 1}-01-01`);
    expect(component.form.controls.dateOfBirth.hasError('badDate')).toBe(true);
    component.form.controls.dateOfBirth.setValue(`${year - 130}-01-01`);
    expect(component.form.controls.dateOfBirth.hasError('badDate')).toBe(true);
    component.form.controls.dateOfBirth.setValue('1990-05-17');
    expect(component.form.controls.dateOfBirth.valid).toBe(true);
  });

  it('needs at least one industry', () => {
    setUp();
    fillValid();
    component.toggleIndustry(11);
    component.registerAccount();
    expect(registerAccount).not.toHaveBeenCalled();
    expect(component.industryCount()).toBe(0);
  });

  it('sends optional answers as null and risk only when set', () => {
    setUp();
    fillValid();
    component.registerAccount();
    expect(registerAccount).toHaveBeenCalledOnce();
    expect(registerAccount.mock.calls[0][0]).toMatchObject({
      firstName: 'Asha',
      stateCode: null,
      city: null,
      address: null,
      professionId: null,
      riskTolerance: null,
      riskCapacity: null,
      annualIncome: null,
      industryIds: [11],
    });
    expect(component.isDone()).toBe(true);
  });

  it('sends risk values, a profession and the picked industries', () => {
    setUp();
    fillValid('US');
    component.form.patchValue({ stateCode: 'CA', professionId: '1', annualIncome: 50000 });
    component.setRisk('tolerance', { target: { value: '70' } } as unknown as Event);
    component.setRisk('capacity', { target: { value: '30' } } as unknown as Event);
    component.toggleIndustry(12);
    component.registerAccount();
    expect(registerAccount.mock.calls[0][0]).toMatchObject({
      stateCode: 'CA',
      professionId: 1,
      annualIncome: 50000,
      riskTolerance: 70,
      riskCapacity: 30,
      industryIds: [11, 12],
    });
    component.clearRisk('tolerance');
    component.clearRisk('capacity');
    expect(component.riskTolerance()).toBeNull();
    expect(component.riskCapacity()).toBeNull();
  });

  it('marks the fields the service refused', () => {
    setUp(
      of(OPTIONS),
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'taken', details: { email: 'An account with this email already exists' } },
          }),
      ),
    );
    fillValid();
    component.registerAccount();
    expect(component.errorOf('email')).toBe('An account with this email already exists');
    expect(component.isDone()).toBe(false);
    expect(component.isSaving()).toBe(false);
    component.form.controls.email.setValue('other@example.com');
    expect(component.errorOf('email')).toBe('');
  });

  it('shows a general message when the service cannot be reached', () => {
    setUp(
      of(OPTIONS),
      throwError(() => new HttpErrorResponse({ status: 0 })),
    );
    fillValid();
    component.registerAccount();
    expect(component.submitError()).toContain('not reachable');
  });
});
