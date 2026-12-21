import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Account, RegistrationOptions } from '../../core/auth/auth.models';
import { ProfileService } from '../../core/auth/profile.service';
import { RegistrationService } from '../../core/auth/registration.service';
import { ProfileComponent } from './profile.component';

const ACCOUNT: Account = {
  id: 7,
  firstName: 'Asha',
  lastName: 'Rao',
  email: 'asha@example.com',
  dateOfBirth: '1990-05-17',
  age: 36,
  hasRecoveryCode: true,
  mustChangePassword: false,
  countryCode: 'US',
  countryName: 'United States',
  currencyCode: 'USD',
  stateCode: 'CA',
  stateName: 'California',
  city: 'San Jose',
  address: null,
  profession: { id: 1, name: 'Teacher' },
  annualIncome: 120000,
  riskTolerance: 60,
  riskCapacity: null,
  retirementTargetAmount: 2000000,
  retirementTargetYear: 2055,
  currentYearTarget: null,
  investmentFocus: [{ industryId: 11, industryName: 'Software', sectorName: 'Technology' }],
  createdAt: '2026-12-18T00:00:00Z',
};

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

describe('ProfileComponent', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let component: ProfileComponent;
  let updateProfile: ReturnType<typeof vi.fn>;

  function setUp(getProfile = of(ACCOUNT), update = of({ ...ACCOUNT, firstName: 'Meera' })): void {
    updateProfile = vi.fn().mockReturnValue(update);
    TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideRouter([]),
        {
          provide: ProfileService,
          useValue: {
            getProfile: () => getProfile,
            updateProfile,
            getSignIns: () => of([]),
            getActivity: () => of({ activity: [], page: 0, size: 10, total: 0 }),
          },
        },
        { provide: RegistrationService, useValue: { getOptions: () => of(OPTIONS) } },
      ],
    });
    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows what the account holds, with — for what is missing', () => {
    setUp();
    expect(text()).toContain('Asha Rao');
    expect(text()).toContain('San Jose, California, United States');
    expect(text()).toContain('$120,000');
    expect(text()).toContain('60 / 100');
    expect(text()).toContain('Software');
    expect(component.text(null)).toBe('—');
    expect(component.riskText(null)).toBe('—');
    expect(component.money(null, 'USD')).toBe('—');
  });

  it('shows a message and a retry when the profile cannot load', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(text()).toContain('could not be loaded');
  });

  it('opens the form filled with the saved values and cancels without saving', () => {
    setUp();
    component.startEdit();
    fixture.detectChanges();
    expect(component.form.controls.firstName.value).toBe('Asha');
    expect(component.form.controls.stateCode.value).toBe('CA');
    expect(component.industryIds()).toEqual([11]);
    expect(component.riskTolerance()).toBe(60);
    expect(component.riskCapacity()).toBeNull();
    component.cancelEdit();
    expect(component.isEditing()).toBe(false);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('does not save an incomplete form', () => {
    setUp();
    component.startEdit();
    component.form.controls.firstName.setValue('');
    component.toggleIndustry(11);
    component.save();
    expect(updateProfile).not.toHaveBeenCalled();
    expect(component.errorOf('firstName')).toBe('This is required');
    expect(component.saveError()).toContain('need your attention');
  });

  it('saves the whole form, with null for optional values, and shows the saved account', () => {
    setUp();
    component.startEdit();
    component.form.patchValue({ firstName: 'Meera', address: '', professionId: '' });
    component.toggleIndustry(12);
    component.clearRisk('tolerance');
    component.setRisk('capacity', { target: { value: '30' } } as unknown as Event);
    component.save();
    expect(updateProfile.mock.calls[0][0]).toMatchObject({
      firstName: 'Meera',
      address: null,
      professionId: null,
      stateCode: 'CA',
      riskTolerance: null,
      riskCapacity: 30,
      industryIds: [11, 12],
      annualIncome: 120000,
    });
    expect(component.account()?.firstName).toBe('Meera');
    expect(component.isEditing()).toBe(false);
    expect(component.savedMessage()).toContain('saved');
  });

  it('marks the fields the service refused and keeps the form open', () => {
    setUp(
      of(ACCOUNT),
      throwError(() => new HttpErrorResponse({ status: 400, error: { details: { city: 'Too long' } } })),
    );
    component.startEdit();
    component.save();
    expect(component.errorOf('city')).toBe('Too long');
    expect(component.isEditing()).toBe(true);
    expect(component.isSaving()).toBe(false);
  });

  it('asks for a state only for a country that has a state list', () => {
    setUp();
    component.startEdit();
    component.form.controls.countryCode.setValue('GB');
    expect(component.states()).toEqual([]);
    expect(component.form.controls.stateCode.valid).toBe(true);
    component.form.controls.countryCode.setValue('US');
    expect(component.form.controls.stateCode.hasError('required')).toBe(true);
  });
});
