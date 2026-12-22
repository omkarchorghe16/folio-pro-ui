import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { ActivityPage, AdminAccount, AdminUserPage, NewAdmin, SignIn } from './auth.models';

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

  /** Switches an admin off without deleting it: every sign-in of it ends. Refused for yourself and for the last active admin. */
  disableAdmin(adminId: number): Observable<AdminAccount> {
    return this.http.post<AdminAccount>(accountsUrl(`/api/v1/admin/admins/${adminId}/disable`), {});
  }

  /** Switches a disabled admin back on. */
  enableAdmin(adminId: number): Observable<AdminAccount> {
    return this.http.post<AdminAccount>(accountsUrl(`/api/v1/admin/admins/${adminId}/enable`), {});
  }

  changePassword(adminId: number, newPassword: string): Observable<void> {
    return this.http.put<void>(accountsUrl(`/api/v1/admin/admins/${adminId}/password`), { newPassword });
  }

  /** The people who registered, newest first, with who is locked or has no recovery code. */
  getUsers(page: number, size: number): Observable<AdminUserPage> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<AdminUserPage>(accountsUrl('/api/v1/admin/accounts'), { params });
  }

  /** Opens a locked sign in at once; wasLocked is false when nothing was locked. */
  unlockUser(accountId: number): Observable<{ wasLocked: boolean }> {
    return this.http.post<{ wasLocked: boolean }>(accountsUrl(`/api/v1/admin/accounts/${accountId}/unlock`), {});
  }

  /** Gives a person a temporary password (shown only now), ends their sign-ins and makes them choose their own. */
  issueTemporaryPassword(accountId: number): Observable<{ temporaryPassword: string }> {
    return this.http.post<{ temporaryPassword: string }>(accountsUrl(`/api/v1/admin/accounts/${accountId}/temporary-password`), {});
  }

  /** Deletes a person's account softly: the status becomes DELETED and every sign-in ends; nothing is erased, and the email is free again. */
  deleteUser(accountId: number): Observable<void> {
    return this.http.delete<void>(accountsUrl(`/api/v1/admin/accounts/${accountId}`));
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
