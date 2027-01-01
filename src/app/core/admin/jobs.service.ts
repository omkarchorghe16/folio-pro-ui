import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** One scheduled job of folio-market-feed-svc. A last run is null until there was one. */
export interface ScheduledJob {
  job: string;
  title: string;
  schedule: string;
  description: string;
  enabled: boolean;
  /** By its schedule. */
  lastRunAt: string | null;
  lastRunOk: boolean | null;
  /** With Run now on the Admin page. */
  lastManualRunAt: string | null;
  lastManualRunOk: boolean | null;
}

/** The switches of the scheduled jobs (admin only). Every job is off until switched on. */
@Injectable({ providedIn: 'root' })
export class JobsService {
  private readonly http = inject(HttpClient);

  getJobs(): Observable<ScheduledJob[]> {
    return this.http.get<ScheduledJob[]>('/api/jobs');
  }

  setEnabled(job: string, enabled: boolean): Observable<ScheduledJob[]> {
    return this.http.put<ScheduledJob[]>(`/api/jobs/${job}`, { enabled });
  }
}
