import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';

/** The steps that start from an emailed link, so they need no sign in (folio-accounts-api, /api/v1/auth). */
@Injectable({ providedIn: 'root' })
export class RecoveryService {
  private readonly http = inject(HttpClient);

  /** Asks for a reset link. The answer is the same for every address, so it never shows who has an account. */
  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(accountsUrl('/api/v1/auth/forgot-password'), { email });
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(accountsUrl('/api/v1/auth/reset-password'), { token, newPassword });
  }

  /** Confirms a new email address; resolves to the address the account now uses. */
  confirmEmail(token: string): Observable<{ email: string }> {
    return this.http.post<{ email: string }>(accountsUrl('/api/v1/auth/confirm-email'), { token });
  }
}
