import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { needsAccessToken } from './accounts-url';
import { goToSignIn } from './session-ended';
import { AuthService } from './auth.service';

/**
 * Adds the access token to the calls that need it (every call of the three services except the open ones, see
 * needsAccessToken), and to no other call. A token near its end is swapped first, so a page left open for a while keeps working. A 401 on such a
 * call means the sign in is over (ended from another device, or expired), so the session is dropped and the person goes
 * to Sign in.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.accessToken() || !needsAccessToken(request.url)) {
    return next(request);
  }
  return auth.ensureSignedIn().pipe(
    switchMap(() => {
      const token = auth.accessToken();
      return next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request);
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.expire();
        goToSignIn(router, 'expired');
      }
      return throwError(() => error);
    }),
  );
};
