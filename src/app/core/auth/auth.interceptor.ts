import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { needsAccessToken } from './accounts-url';
import { AuthService } from './auth.service';

/**
 * Adds the access token to the calls of folio-accounts-api that need it, and to no other call. A 401 on such a call means
 * the sign in is over (ended from another device, or expired), so the session is dropped and the person goes to Sign in.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.accessToken();
  if (!token || !needsAccessToken(request.url)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.expire();
        void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
