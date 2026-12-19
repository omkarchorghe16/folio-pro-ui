import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LegalLinksComponent } from '../../shared/components/legal-links/legal-links.component';
import { Router, RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { PreferencesService } from '../../core/preferences/preferences.service';

/** The first page: sign in with email and password. The admin signs in here with the admin name instead of an email. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, LegalLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly preferences = inject(PreferencesService);

  readonly error = signal('');
  readonly isSigningIn = signal(false);

  signIn(event: Event, identifier: string, password: string): void {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      this.error.set('Enter your email and password.');
      return;
    }
    this.error.set('');
    this.isSigningIn.set(true);
    this.auth.login(identifier, password).subscribe({
      next: (session) => {
        // The start page is the person's own choice; a failed load simply opens the default one.
        this.preferences.load().subscribe(() => {
          this.isSigningIn.set(false);
          void this.router.navigateByUrl(this.preferences.startRoute(session.role === 'ADMIN'));
        });
      },
      error: (failure: unknown) => {
        this.isSigningIn.set(false);
        this.error.set(accountsErrorMessage(failure, 'Sign in failed.'));
      },
    });
  }
}
