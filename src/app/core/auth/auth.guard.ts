import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { AuthService } from './auth.service';

/**
 * Lets signed-in people through; anyone else goes to the sign in page. It also refreshes the list of page switches (at
 * most every 30 seconds), so an admin's change reaches every open session at its next navigation.
 */
export const authGuard: CanActivateChildFn = () => {
  const router = inject(Router);
  const features = inject(FeatureFlagsService);
  return inject(AuthService).ensureSignedIn().pipe(
    switchMap((isSignedIn) => (isSignedIn ? features.ensureFresh().pipe(map(() => true)) : of(router.createUrlTree(['/login'])))),
  );
};

/** Lets only the admin through; a signed-in person goes to the dashboard, anyone else to sign in. */
export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth.ensureSignedIn().pipe(
    map((isSignedIn) => (isSignedIn ? (auth.isAdmin() ? true : router.createUrlTree(['/dashboard'])) : router.createUrlTree(['/login']))),
  );
};
