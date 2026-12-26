import { HttpClient } from '@angular/common/http';
import { Injectable, NgZone, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Observable, filter, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';
import { AuthService } from '../auth/auth.service';

const ALERTS_PATH = '/api/v1/admin/alerts';
const REFRESH_MILLISECONDS = 60_000;

/** Something that went wrong. `endedAt` is null while it goes on; `unread` says it started after this admin last looked. */
export interface AdminAlert {
  kind: string;
  severity: 'critical' | 'warning';
  subject: string | null;
  title: string;
  advice: string;
  startedAt: string;
  endedAt: string | null;
  unread: boolean;
}

/** The last seven days (GET /api/v1/admin/alerts). `available` is false when the checks themselves cannot be read. */
export interface AdminAlerts {
  checkedAt: string;
  available: boolean;
  unread: number;
  lastBackup: { finishedAt: string; sizeBytes: number } | null;
  alerts: AdminAlert[];
}

/**
 * The alerts of the bell in the top bar and of Admin > Alerts. The app component starts it once: while an admin is signed in
 * it asks when a page opens (at most once a minute) and every minute in a visible tab. Nobody else's browser asks.
 */
@Injectable({ providedIn: 'root' })
export class AlertsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private askedAt = 0;

  private readonly current = signal<AdminAlerts | null>(null);
  readonly latest = this.current.asReadonly();
  readonly failed = signal(false);
  readonly unread = computed(() => this.current()?.unread ?? 0);

  constructor() {
    effect(() => {
      if (!this.auth.isAdmin()) {
        this.current.set(null);
        this.askedAt = 0;
      }
    });
  }

  start(): void {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.refreshIfOld());
    // Outside the zone, so a timer that never ends does not keep the app from being "stable".
    this.zone.runOutsideAngular(() => setInterval(() => this.refreshIfOld(), REFRESH_MILLISECONDS));
  }

  refresh(): void {
    this.askedAt = Date.now();
    this.http.get<AdminAlerts>(accountsUrl(ALERTS_PATH)).subscribe({
      next: (alerts) => {
        this.current.set(alerts);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }

  /** Takes the count off the bell on every device of this admin. The list keeps its "New" marks until it is read again. */
  markSeen(): Observable<void> {
    return this.http
      .post<void>(accountsUrl(`${ALERTS_PATH}/seen`), null)
      .pipe(tap(() => this.current.update((alerts) => alerts && { ...alerts, unread: 0 })));
  }

  private refreshIfOld(): void {
    if (this.auth.isAdmin() && !document.hidden && Date.now() - this.askedAt >= REFRESH_MILLISECONDS - 1000) {
      this.refresh();
    }
  }
}
