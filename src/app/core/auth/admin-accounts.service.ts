import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { ActivityPage, AdminAccount, NewAdmin, SignIn } from './auth.models';

/** The admin accounts of folio-accounts-api; every call needs the admin token, which the interceptor adds. */
@Injectable({ providedIn: 'root' })
export class AdminAccountsService {
  private readonly http = inject(HttpClient);

  getAdmins(): Observable<AdminAccount[]> {
    return this.http.get<AdminAccount[]>(accountsUrl('/api/v1/admin/admins'));
  }

  createAdmin(admin: NewAdmin): Observable<AdminAccount> {
    return this.http.post<AdminAccount>(accountsUrl('/api/v1/admin/admins'), admin);
  }

  /** Emails the admin a fresh link to choose a password; the earlier link stops working. */
  resendInvite(adminId: number): Observable<void> {
    return this.http.post<void>(accountsUrl(`/api/v1/admin/admins/${adminId}/invite`), {});
  }

  changePassword(adminId: number, newPassword: string): Observable<void> {
    return this.http.put<void>(accountsUrl(`/api/v1/admin/admins/${adminId}/password`), { newPassword });
  }

  /** Everyone's sign-in activity, newest first; one account's with accountId. */
  getActivity(page: number, size: number, accountId: number | null): Observable<ActivityPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (accountId !== null) {
      params = params.set('accountId', accountId);
    }
    return this.http.get<ActivityPage>(accountsUrl('/api/v1/admin/activity'), { params });
  }

  getSignIns(): Observable<SignIn[]> {
    return this.http.get<SignIn[]>(accountsUrl('/api/v1/admin/sessions'));
  }

  endSignIn(signInId: string): Observable<void> {
    return this.http.delete<void>(accountsUrl(`/api/v1/admin/sessions/${encodeURIComponent(signInId)}`));
  }
}
