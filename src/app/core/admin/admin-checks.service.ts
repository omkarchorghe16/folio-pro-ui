import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';

const CHECKS_PATH = '/api/v1/admin/checks';

export type AdminCheck = 'MUTUAL_FUND_SYNC_STATUS' | 'NEWS_SERVICE_HEALTH' | 'WATCHLIST_SERVICE';

/** When an admin last ran a check of the Admin page. The last two are missing until somebody does. */
export interface AdminCheckRun {
  check: AdminCheck;
  lastRunAt?: string;
  lastRunOk?: boolean;
}

/** The last run of each health and service check, kept by folio-accounts-api (admin only). */
@Injectable({ providedIn: 'root' })
export class AdminChecksService {
  private readonly http = inject(HttpClient);

  getRuns(): Observable<AdminCheckRun[]> {
    return this.http.get<AdminCheckRun[]>(accountsUrl(CHECKS_PATH));
  }

  saveRun(check: AdminCheck, passed: boolean): Observable<AdminCheckRun> {
    return this.http.put<AdminCheckRun>(accountsUrl(`${CHECKS_PATH}/${check}`), { passed });
  }
}
