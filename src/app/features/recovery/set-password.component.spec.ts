import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ProfileService } from '../../core/auth/profile.service';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { SetPasswordComponent } from './set-password.component';

describe('SetPasswordComponent', () => {
  const submit = () => new Event('submit');

  function setUp(answer: Observable<void> = of(undefined)) {
    const changePassword = vi.fn().mockReturnValue(answer);
    const passwordChanged = vi.fn();
    const logout = vi.fn();
    TestBed.configureTestingModule({
      imports: [SetPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: ProfileService, useValue: { changePassword } },
        { provide: AuthService, useValue: { passwordChanged, logout, isAdmin: () => false } },
        { provide: PreferencesService, useValue: { startRoute: () => '/dashboard' } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SetPasswordComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, changePassword, passwordChanged, logout, navigate };
  }

  it('checks the passwords before sending', () => {
    const { component, changePassword } = setUp();
    component.save(submit(), '', 'short', 'short');
    expect(component.fieldErrorOf('currentPassword')).toContain('temporary password');
    expect(component.fieldErrorOf('newPassword')).toContain('8 to 72');
    component.save(submit(), 'Temp-pass-1', 'Moonrise2027', 'Different2027');
    expect(component.fieldErrorOf('newPassword')).toContain('do not match');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('changes the password, lifts the forced change and goes to the start page', () => {
    const { component, changePassword, passwordChanged, navigate } = setUp();
    component.save(submit(), 'Temp-pass-1', 'Moonrise2027', 'Moonrise2027');
    expect(changePassword).toHaveBeenCalledWith('Temp-pass-1', 'Moonrise2027');
    expect(passwordChanged).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('marks the field when the temporary password is wrong and stays on the page', () => {
    const { component, passwordChanged, navigate } = setUp(
      throwError(() => new HttpErrorResponse({ status: 400, error: { details: { currentPassword: 'The password is not correct' } } })),
    );
    component.save(submit(), 'Wrong-pass1', 'Moonrise2027', 'Moonrise2027');
    expect(component.fieldErrorOf('currentPassword')).toBe('The password is not correct');
    expect(passwordChanged).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('lets the person sign out instead', () => {
    const { component, logout, navigate } = setUp();
    component.signOut();
    expect(logout).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
