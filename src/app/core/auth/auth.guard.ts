import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Lets signed-in people through; anyone else goes to the sign in page. */
export const authGuard: CanActivateChildFn = () => {
  const router = inject(Router);
  return inject(AuthService).ensureSignedIn().pipe(map((isSignedIn) => isSignedIn || router.createUrlTree(['/login'])));
};

/** Lets only the admin through; a signed-in person goes to the dashboard, anyone else to sign in. */
export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth.ensureSignedIn().pipe(
    map((isSignedIn) => (isSignedIn ? (auth.isAdmin() ? true : router.createUrlTree(['/dashboard'])) : router.createUrlTree(['/login']))),
  );
};
