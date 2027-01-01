import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { PreferencesService } from '../preferences/preferences.service';
import { AuthService } from './auth.service';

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
  return auth.ensureSignedIn().pipe(
    switchMap((isSignedIn) => {
      if (!isSignedIn) {
        return of(router.createUrlTree(['/login']));
      }
      // After an admin's temporary password the person must choose their own before anything else opens.
      if (auth.mustChangePassword() && !state.url.startsWith(SET_PASSWORD_URL)) {
        return of(router.createUrlTree([SET_PASSWORD_URL]));
      }
      return forkJoin([features.ensureFresh(), preferences.ensureLoaded()]).pipe(map(() => true));
    }),
  );
};

/** Where a person with a temporary password is sent. */
export const SET_PASSWORD_URL = '/set-password';

/** Lets only the admin through; a signed-in person goes to the dashboard, anyone else to sign in. */
export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth
    .ensureSignedIn()
    .pipe(
      map((isSignedIn) => (isSignedIn ? (auth.isAdmin() ? true : router.createUrlTree(['/dashboard'])) : router.createUrlTree(['/login']))),
    );
};
