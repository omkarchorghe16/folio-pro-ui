import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { BRAND } from '../../core/site/site-info';
import { AnalysisPreviewComponent } from '../../shared/components/analysis-preview/analysis-preview.component';
import { BrandPointsComponent } from '../../shared/components/brand-points/brand-points.component';
import { LegalLinksComponent } from '../../shared/components/legal-links/legal-links.component';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { takeReturnPage } from '../../core/auth/return-page';
import { sessionEndNotice } from '../../core/auth/session-ended';
import { ProfileService } from '../../core/auth/profile.service';
import { SET_PASSWORD_URL } from '../../core/auth/auth.guard';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { catchError, map, of } from 'rxjs';
import { PasswordFieldComponent } from '../../shared/ui/password-field.component';

/** The first page: sign in with email and password. The admin signs in here with the admin name instead of an email. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, LegalLinksComponent, BrandPointsComponent, AnalysisPreviewComponent, PasswordFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly preferences = inject(PreferencesService);
  private readonly profile = inject(ProfileService);
  private readonly route = inject(ActivatedRoute);

  protected readonly brand = BRAND;
  readonly error = signal('');
  readonly isSigningIn = signal(false);
  /** Why the person was sent here without asking (the session ended, or the page was idle); empty on a normal visit. */
  protected readonly notice = sessionEndNotice(this.route.snapshot.queryParamMap.get('reason'));

  /** Someone already signed in who opens `/` or `/login` goes to the start page (Admin or Dashboard), not the form. */
  ngOnInit(): void {
    if (this.auth.isSignedIn()) {
      void this.router.navigateByUrl(this.preferences.startRoute(this.auth.isAdmin()));
    }
  }

  /** True for a person (not the admin) whose account has no recovery code; a failed look counts as no. */
  private needsRecoveryCode(isAdmin: boolean) {
    return isAdmin
      ? of(false)
      : this.profile.getProfile().pipe(
          map((account) => !account.hasRecoveryCode),
          catchError(() => of(false)),
        );
  }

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
        const returnPage = takeReturnPage(session.accountId);
        if (session.mustChangePassword) {
          // An admin gave this person a temporary password: they choose their own before anything else.
          this.isSigningIn.set(false);
          void this.router.navigateByUrl(SET_PASSWORD_URL);
          return;
        }
        // The page is loaded first so the person's other Settings apply from the first screen; a failed load changes nothing.
        this.preferences.load().subscribe(() => {
          this.needsRecoveryCode(session.role === 'ADMIN').subscribe((needsCode) => {
            this.isSigningIn.set(false);
            // Back to the page where the session ended, else the start page. An account made before recovery codes has none: the profile page asks the person to make one.
            void this.router.navigateByUrl(needsCode ? '/profile' : (returnPage ?? this.preferences.startRoute(session.role === 'ADMIN')));
          });
        });
      },
      error: (failure: unknown) => {
        this.isSigningIn.set(false);
        this.error.set(accountsErrorMessage(failure, 'Sign in failed.'));
      },
    });
  }
}
