import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { needsAccessToken } from './accounts-url';
import { AuthService } from './auth.service';

/**
 * Adds the access token to the calls that need it (folio-accounts-api and folio-portfolio-api, see needsAccessToken), and
 * to no other call. A token near its end is swapped first, so a page left open for a while keeps working. A 401 on such a
 * call means the sign in is over (ended from another device, or expired), so the session is dropped and the person goes
 * to Sign in.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.accessToken() || !needsAccessToken(request.url, request.method)) {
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
        void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
