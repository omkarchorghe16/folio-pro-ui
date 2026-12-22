import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';

/** The last five minutes of one service, from Prometheus. A value is null when Prometheus does not have it. */
export interface ServiceMetrics {
  requestsPerSecond: number | null;
  serverErrorRatio: number | null;
  p95Millis: number | null;
  heapUsedMegabytes: number | null;
  heapMaxMegabytes: number | null;
  databaseConnectionsActive: number | null;
  databaseConnectionsMax: number | null;
  uptimeSeconds: number | null;
}

export interface ServiceStatus {
  service: string;
  purpose: string;
  status: 'UP' | 'DOWN';
  responseMillis: number | null;
  metrics: ServiceMetrics | null;
}

export interface SystemUsage {
  accountsByStatus: Record<string, number>;
  activeSessions: number;
  signInsLast24Hours: number;
  failedSignInsLast24Hours: number;
  blockedSignInsLast24Hours: number;
  registrationsLast24Hours: number;
}

export interface SystemStatus {
  checkedAt: string;
  services: ServiceStatus[];
  prometheusAvailable: boolean;
  usage: SystemUsage;
}

/** GET /api/v1/admin/system/status of folio-accounts-api: health, performance and usage in one call (admin only). */
@Injectable({ providedIn: 'root' })
export class SystemStatusService {
  private readonly http = inject(HttpClient);

  getStatus(): Observable<SystemStatus> {
    return this.http.get<SystemStatus>(accountsUrl('/api/v1/admin/system/status'));
  }
}
