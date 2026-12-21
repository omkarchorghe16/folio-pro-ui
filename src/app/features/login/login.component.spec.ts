import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AuthSession } from '../../core/auth/auth.models';
import { ProfileService } from '../../core/auth/profile.service';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { LoginComponent } from './login.component';

function session(role: 'USER' | 'ADMIN'): AuthSession {
  return { accessToken: 'a', refreshToken: null, role, accountId: null, expiresAt: Date.now() + 1000 };
}

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let login: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let signedInAs: 'USER' | 'ADMIN' | null;
  let getProfile: ReturnType<typeof vi.fn>;

  function setUp(answer: Observable<AuthSession>, alreadySignedInAs: 'USER' | 'ADMIN' | null = null): HTMLElement {
    login = vi.fn().mockReturnValue(answer);
    getProfile = vi.fn().mockReturnValue(of({ hasRecoveryCode: true }));
    signedInAs = alreadySignedInAs;
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login, isSignedIn: () => signedInAs !== null, isAdmin: () => signedInAs === 'ADMIN' } },
        { provide: ProfileService, useValue: { getProfile } },
        {
          provide: PreferencesService,
          useValue: {
            load: () => of({}),
            startRoute: (isAdmin: boolean) => (isAdmin ? '/admin' : '/dashboard'),
          },
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function submit(root: HTMLElement, identifier: string, password: string): void {
    (root.querySelector('#identifier') as HTMLInputElement).value = identifier;
    (root.querySelector('#password') as HTMLInputElement).value = password;
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('asks for both answers before calling the service', () => {
    const root = setUp(of(session('USER')));
    submit(root, 'asha@example.com', '');
    expect(login).not.toHaveBeenCalled();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Enter your email and password');
  });

  it('skips the form and opens the Dashboard when a person is already signed in', () => {
    setUp(of(session('USER')), 'USER');
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('skips the form and opens Admin when the admin is already signed in', () => {
    setUp(of(session('ADMIN')), 'ADMIN');
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('opens the dashboard after a person signs in', () => {
    const root = setUp(of(session('USER')));
    submit(root, 'asha@example.com', 'pw');
    expect(login).toHaveBeenCalledWith('asha@example.com', 'pw');
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('sends a person with a temporary password to choose their own first', () => {
    const root = setUp(of({ ...session('USER'), mustChangePassword: true }));
    submit(root, 'asha@example.com', 'Temp-pass-1');
    expect(navigate).toHaveBeenCalledWith('/set-password');
    expect(getProfile).not.toHaveBeenCalled();
  });

  it('asks an account without a recovery code to make one on the profile page', () => {
    const root = setUp(of(session('USER')));
    getProfile.mockReturnValue(of({ hasRecoveryCode: false }));
    submit(root, 'asha@example.com', 'pw');
    expect(navigate).toHaveBeenCalledWith('/profile');
  });

  it('still opens the dashboard when the profile cannot be read', () => {
    const root = setUp(of(session('USER')));
    getProfile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    submit(root, 'asha@example.com', 'pw');
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('does not read a profile for the admin', () => {
    const root = setUp(of(session('ADMIN')));
    submit(root, 'admin', 'pw');
    expect(getProfile).not.toHaveBeenCalled();
  });

  it('opens Admin after the admin signs in', () => {
    const root = setUp(of(session('ADMIN')));
    submit(root, 'admin', 'pw');
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('shows the service message when sign in is refused', () => {
    const root = setUp(throwError(() => new HttpErrorResponse({ status: 401, error: { detail: 'Email or password is not correct' } })));
    submit(root, 'asha@example.com', 'bad');
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Email or password is not correct');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('links to the registration page', () => {
    const root = setUp(of(session('USER')));
    expect(root.querySelector('a[href="/register"]')).not.toBeNull();
  });
});
