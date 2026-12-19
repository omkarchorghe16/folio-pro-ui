import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Lets signed-in people through; anyone else goes to the sign in page. */
export const authGuard: CanActivateChildFn = () => {
  const router = inject(Router);
  return inject(AuthService).ensureSignedIn().pipe(map((isSignedIn) => isSignedIn || router.createUrlTree(['/login'])));
};
