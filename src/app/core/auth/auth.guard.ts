import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { PreferencesService } from '../preferences/preferences.service';
import { AuthService } from './auth.service';
import { rememberPage } from './return-page';

/**
 * Lets signed-in people through; anyone else goes to the sign in page. The first page waits for the list
 * of page switches and the person's Settings choices (a few seconds at most). Later the list is renewed in the background, at
 * most every 30 seconds, so a click in the menu opens its page at once and an admin's change reaches every open session.
 */
export const authGuard: CanActivateChildFn = (_route, state) => {
  const router = inject(Router);
  const features = inject(FeatureFlagsService);
  const preferences = inject(PreferencesService);
  const auth = inject(AuthService);
  const signIn = signInPage(router, auth);
  return hasSession(auth).pipe(
    switchMap((isSignedIn) => {
      if (!isSignedIn) {
        rememberPage(state.url);
        return of(signIn);
      }
      // After an admin's temporary password the person must choose their own before anything else opens.
      if (auth.mustChangePassword() && !state.url.startsWith(SET_PASSWORD_URL)) {
        return of(router.createUrlTree([SET_PASSWORD_URL]));
      }
      return forkJoin([features.ensureFresh(), preferences.ensureLoaded()]).pipe(map(() => true));
    }),
  );
};

/** While the accounts service cannot be reached a person who is signed in stays so; the page says what it cannot load. */
function hasSession(auth: AuthService): Observable<boolean> {
  return auth.ensureSignedIn().pipe(catchError(() => of(auth.isSignedIn())));
}

/** Sign in, which says that the session has ended to a person who had one until now. */
function signInPage(router: Router, auth: AuthService): UrlTree {
  return router.createUrlTree(['/login'], { queryParams: auth.isSignedIn() ? { reason: 'expired' } : {} });
}

/** Where a person with a temporary password is sent. */
export const SET_PASSWORD_URL = '/set-password';

/** Lets only the admin through; a signed-in person goes to the dashboard, anyone else to sign in. */
export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const signIn = signInPage(router, auth);
  return hasSession(auth).pipe(map((isSignedIn) => (isSignedIn ? (auth.isAdmin() ? true : router.createUrlTree(['/dashboard'])) : signIn)));
};
