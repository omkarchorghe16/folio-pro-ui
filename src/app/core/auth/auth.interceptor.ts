import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { needsAccessToken } from './accounts-url';
import { AuthService } from './auth.service';

/** Adds the access token to the calls of folio-accounts-api that need it, and to no other call. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(AuthService).accessToken();
  if (!token || !needsAccessToken(request.url)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
