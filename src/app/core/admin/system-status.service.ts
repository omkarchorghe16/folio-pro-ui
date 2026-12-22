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

/** The AI numbers of one range (GET /api/v1/admin/system/ai). A value is null when there is no data in the range. */
export interface AiTotals {
  requests: number | null;
  successRatio: number | null;
  medianSeconds: number | null;
  p95Seconds: number | null;
  fallbacks: number | null;
  modelFallbacks: number | null;
}

export interface AiProviderUsage {
  provider: string;
  requests: number | null;
  successRatio: number | null;
  rateLimited: number | null;
  medianSeconds: number | null;
  p95Seconds: number | null;
  waitP95Seconds: number | null;
}

export interface AiKindUsage {
  type: string;
  analyses: number | null;
  answeredRatio: number | null;
  p95Seconds: number | null;
}

export interface AiUsage {
  checkedAt: string;
  range: string;
  prometheusAvailable: boolean;
  totals: AiTotals;
  providers: AiProviderUsage[];
  kinds: AiKindUsage[];
}

/** The ranges the AI numbers can be asked for. */
export type AiUsageRange = '1h' | '6h' | '24h' | '7d' | '30d';

/** GET /api/v1/admin/system/status of folio-accounts-api: health, performance and usage in one call (admin only). */
@Injectable({ providedIn: 'root' })
export class SystemStatusService {
  private readonly http = inject(HttpClient);

  getStatus(): Observable<SystemStatus> {
    return this.http.get<SystemStatus>(accountsUrl('/api/v1/admin/system/status'));
  }

  /** GET /api/v1/admin/system/ai: how the AI analyses are doing over a range, read from Prometheus by folio-accounts-api. */
  getAiUsage(range: AiUsageRange): Observable<AiUsage> {
    return this.http.get<AiUsage>(accountsUrl('/api/v1/admin/system/ai'), { params: { range } });
  }
}
