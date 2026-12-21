import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';

/**
 * Getting back in without a sign in (folio-accounts-api, /api/v1/auth). The recovery code needs no email. The emailed-link calls
 * stay for old links and for a later mail mode; the pages do not offer them while no email is sent.
 */
@Injectable({ providedIn: 'root' })
export class RecoveryService {
  private readonly http = inject(HttpClient);

  /** Sets a new password with the recovery code; answers the new code, shown only now. The person's sign-ins all end. */
  resetWithCode(email: string, recoveryCode: string, newPassword: string): Observable<{ recoveryCode: string }> {
    return this.http.post<{ recoveryCode: string }>(accountsUrl('/api/v1/auth/reset-with-code'), { email, recoveryCode, newPassword });
  }

  /** Asks for a reset link (dormant: no email is sent). The answer is the same for every address, so it never shows who has an account. */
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
