import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { AdminAccount, NewAdmin } from './auth.models';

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

  changePassword(adminId: number, newPassword: string): Observable<void> {
    return this.http.put<void>(accountsUrl(`/api/v1/admin/admins/${adminId}/password`), { newPassword });
  }
}
