import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { needsAccessToken } from './accounts-url';
import { SESSION_END_NOTICES, goToSignIn, leaveEndedPage } from './session-ended';
import { AuthService } from './auth.service';

/**
 * Adds the access token to the calls that need it (every call of the three services except the open ones, see
 * needsAccessToken), and to no other call. A token near its end is swapped first, so a page left open for a while keeps working. A 401 on such a
 * call means the sign in is over (ended from another device, or expired), so the session is dropped and the person goes
 * to Sign in. Without a session such a call is not sent at all: the service could only refuse it, and the page would show that.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!needsAccessToken(request.url)) {
    return next(request);
  }
  if (!auth.accessToken()) {
    leaveEndedPage(router);
    return throwError(() => sessionEnded(request.url));
  }
  return auth.ensureSignedIn().pipe(
    switchMap(() => {
      const token = auth.accessToken();
      return token
        ? next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
        : throwError(() => sessionEnded(request.url));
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

/** What the service would answer to a call without a token. */
function sessionEnded(url: string): HttpErrorResponse {
  return new HttpErrorResponse({ status: 401, statusText: 'Unauthorized', url, error: { detail: SESSION_END_NOTICES.expired } });
}
