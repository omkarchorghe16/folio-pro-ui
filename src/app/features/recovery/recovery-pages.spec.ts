import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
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
  it('refuses an address that is not an email', () => {
    const forgotPassword = vi.fn();
    const fixture = setUp(ForgotPasswordComponent, { forgotPassword });
    fixture.componentInstance.send(submit(), 'nope');
    expect(forgotPassword).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('valid email');
  });

  it('asks for the link and then says the same thing for any address', () => {
    const forgotPassword = vi.fn().mockReturnValue(of(undefined));
    const fixture = setUp(ForgotPasswordComponent, { forgotPassword });
    fixture.componentInstance.send(submit(), ' asha@example.com ');
    fixture.detectChanges();
    expect(forgotPassword).toHaveBeenCalledWith('asha@example.com');
    expect(text(fixture)).toContain('If an account uses that email');
  });

  it('shows the rate limit message', () => {
    const forgotPassword = vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
    const fixture = setUp(ForgotPasswordComponent, { forgotPassword });
    fixture.componentInstance.send(submit(), 'asha@example.com');
    expect(fixture.componentInstance.error()).toContain('Too many');
    expect(fixture.componentInstance.isSending()).toBe(false);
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
