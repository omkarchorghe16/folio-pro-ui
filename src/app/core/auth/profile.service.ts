import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { Account, ActivityPage, ProfileUpdate, SignIn } from './auth.models';

/** The signed-in person's profile, password, sign-ins and activity (folio-accounts-api, token added by the interceptor). */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  getProfile(): Observable<Account> {
    return this.http.get<Account>(accountsUrl('/api/v1/accounts/me'));
  }

  updateProfile(update: ProfileUpdate): Observable<Account> {
    return this.http.put<Account>(accountsUrl('/api/v1/accounts/me'), update);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>(accountsUrl('/api/v1/accounts/me/password'), { currentPassword, newPassword });
  }

  /** Changes the email at once (the password is checked); no email is sent. Answers the address now in use. */
  changeEmail(newEmail: string, password: string): Observable<{ email: string }> {
    return this.http.post<{ email: string }>(accountsUrl('/api/v1/accounts/me/email'), { newEmail, password });
  }

  /** Makes a new recovery code (the password is checked); the old one stops working. The code is shown only now. */
  createRecoveryCode(currentPassword: string): Observable<{ recoveryCode: string }> {
    return this.http.post<{ recoveryCode: string }>(accountsUrl('/api/v1/accounts/me/recovery-code'), { currentPassword });
  }

  getSignIns(): Observable<SignIn[]> {
    return this.http.get<SignIn[]>(accountsUrl('/api/v1/accounts/me/sessions'));
  }

  endSignIn(signInId: string): Observable<void> {
    return this.http.delete<void>(accountsUrl(`/api/v1/accounts/me/sessions/${encodeURIComponent(signInId)}`));
  }

  getActivity(page: number, size: number): Observable<ActivityPage> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ActivityPage>(accountsUrl('/api/v1/accounts/me/activity'), { params });
  }
}
