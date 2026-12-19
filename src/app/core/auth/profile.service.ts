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

  /** Asks to change the email: a link goes to the new address, and the address changes when it is opened. */
  requestEmailChange(newEmail: string, password: string): Observable<void> {
    return this.http.post<void>(accountsUrl('/api/v1/accounts/me/email'), { newEmail, password });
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
