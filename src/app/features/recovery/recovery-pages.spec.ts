import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RecoveryService } from '../../core/auth/recovery.service';
import { ConfirmEmailComponent } from './confirm-email.component';
import { ForgotPasswordComponent } from './forgot-password.component';
import { ResetPasswordComponent } from './reset-password.component';

function setUp<T>(component: new () => T, service: Partial<RecoveryService>, token: string | null = null) {
  TestBed.configureTestingModule({
    imports: [component],
    providers: [
      provideRouter([]),
      { provide: RecoveryService, useValue: service },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => token } } } },
    ],
  });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return fixture;
}

const text = (fixture: { nativeElement: unknown }) => (fixture.nativeElement as HTMLElement).textContent ?? '';
const submit = (event = new Event('submit')) => event;

describe('ForgotPasswordComponent', () => {
  const fill = (
    fixture: ComponentFixture<ForgotPasswordComponent>,
    email = 'asha@example.com',
    code = 'K7QD-M2XP-9TBH-4WVE',
    password = 'Moonrise2027',
    confirm = password,
  ) => fixture.componentInstance.reset(submit(), email, code, password, confirm);

  it('checks the email, the code and the password before sending', () => {
    const resetWithCode = vi.fn();
    const fixture = setUp(ForgotPasswordComponent, { resetWithCode });
    fill(fixture, 'nope', '', 'short');
    expect(resetWithCode).not.toHaveBeenCalled();
    expect(fixture.componentInstance.fieldErrorOf('email')).toContain('valid email');
    expect(fixture.componentInstance.fieldErrorOf('recoveryCode')).toContain('recovery code');
    expect(fixture.componentInstance.fieldErrorOf('newPassword')).toContain('8 to 72');
    fill(fixture, 'asha@example.com', 'K7QD-M2XP-9TBH-4WVE', 'Moonrise2027', 'Different2027');
    expect(fixture.componentInstance.fieldErrorOf('newPassword')).toContain('do not match');
    expect(resetWithCode).not.toHaveBeenCalled();
  });

  it('resets with the code and shows the new code to save before going on', () => {
    const resetWithCode = vi.fn().mockReturnValue(of({ recoveryCode: 'AAAA-BBBB-CCCC-DDDD' }));
    const fixture = setUp(ForgotPasswordComponent, { resetWithCode });
    fill(fixture, ' asha@example.com ', ' K7QD-M2XP-9TBH-4WVE ');
    fixture.detectChanges();
    expect(resetWithCode).toHaveBeenCalledWith('asha@example.com', 'K7QD-M2XP-9TBH-4WVE', 'Moonrise2027');
    expect(text(fixture)).toContain('AAAA-BBBB-CCCC-DDDD');
    expect(text(fixture)).toContain('signed out everywhere');
    const goOn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.continue');
    expect(goOn?.disabled).toBe(true);
    fixture.componentInstance.codeSaved.set(true);
    fixture.detectChanges();
    expect(goOn?.disabled).toBe(false);
  });

  it('marks the code field when the code or the email is not right', () => {
    const resetWithCode = vi
      .fn()
      .mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({ status: 400, error: { details: { recoveryCode: 'The email or the recovery code is not correct' } } }),
        ),
      );
    const fixture = setUp(ForgotPasswordComponent, { resetWithCode });
    fill(fixture);
    expect(fixture.componentInstance.fieldErrorOf('recoveryCode')).toContain('not correct');
    expect(fixture.componentInstance.isSaving()).toBe(false);
  });

  it('shows the rate limit message', () => {
    const resetWithCode = vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
    const fixture = setUp(ForgotPasswordComponent, { resetWithCode });
    fill(fixture);
    expect(fixture.componentInstance.error()).toContain('Too many');
  });
});

describe('ResetPasswordComponent', () => {
  it('says the link is incomplete without a token', () => {
    const fixture = setUp(ResetPasswordComponent, {}, null);
    expect(text(fixture)).toContain('incomplete');
  });

  it('checks the password and the confirmation before sending', () => {
    const resetPassword = vi.fn().mockReturnValue(of(undefined));
    const fixture = setUp(ResetPasswordComponent, { resetPassword }, 'tok');
    fixture.componentInstance.save(submit(), 'short', 'short');
    expect(fixture.componentInstance.fieldError()).toContain('8 to 72');
    fixture.componentInstance.save(submit(), 'Moonrise2027', 'Different2027');
    expect(fixture.componentInstance.error()).toContain('do not match');
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('changes the password and points to sign in', () => {
    const resetPassword = vi.fn().mockReturnValue(of(undefined));
    const fixture = setUp(ResetPasswordComponent, { resetPassword }, 'tok');
    fixture.componentInstance.save(submit(), 'Moonrise2027', 'Moonrise2027');
    fixture.detectChanges();
    expect(resetPassword).toHaveBeenCalledWith('tok', 'Moonrise2027');
    expect(text(fixture)).toContain('Your password was changed');
  });

  it('offers a new link when the link is no longer valid', () => {
    const resetPassword = vi.fn().mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { details: { token: 'This link has expired or was already used. Ask for a new one.' } },
          }),
      ),
    );
    const fixture = setUp(ResetPasswordComponent, { resetPassword }, 'tok');
    fixture.componentInstance.save(submit(), 'Moonrise2027', 'Moonrise2027');
    fixture.detectChanges();
    expect(text(fixture)).toContain('expired or was already used');
    expect(text(fixture)).toContain('Ask for a new link');
  });
});

describe('ConfirmEmailComponent', () => {
  it('confirms at once and shows the new address', () => {
    const confirmEmail = vi.fn().mockReturnValue(of({ email: 'new@example.com' }));
    const fixture = setUp(ConfirmEmailComponent, { confirmEmail }, 'tok');
    fixture.detectChanges();
    expect(confirmEmail).toHaveBeenCalledWith('tok');
    expect(text(fixture)).toContain('new@example.com');
  });

  it('says why a link did not work', () => {
    const confirmEmail = vi.fn().mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { details: { token: 'This link has expired or was already used.' } },
          }),
      ),
    );
    const fixture = setUp(ConfirmEmailComponent, { confirmEmail }, 'tok');
    fixture.detectChanges();
    expect(text(fixture)).toContain('expired or was already used');
  });

  it('does not call the service without a token', () => {
    const confirmEmail = vi.fn();
    const fixture = setUp(ConfirmEmailComponent, { confirmEmail }, null);
    fixture.detectChanges();
    expect(confirmEmail).not.toHaveBeenCalled();
    expect(text(fixture)).toContain('incomplete');
  });
});
