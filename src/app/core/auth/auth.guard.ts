import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { PreferencesService } from '../preferences/preferences.service';
import { AuthService } from './auth.service';

/**
 * Lets signed-in people through; anyone else goes to the sign in page. It also refreshes the list of page switches (at
 * most every 30 seconds), so an admin's change reaches every open session at its next navigation, and loads the person's
 * Settings choices once.
 */
export const authGuard: CanActivateChildFn = () => {
  const router = inject(Router);
  const features = inject(FeatureFlagsService);
  const preferences = inject(PreferencesService);
  return inject(AuthService)
    .ensureSignedIn()
    .pipe(
      switchMap((isSignedIn) =>
        isSignedIn
          ? forkJoin([features.ensureFresh(), preferences.ensureLoaded()]).pipe(map(() => true))
          : of(router.createUrlTree(['/login'])),
      ),
    );
};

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
