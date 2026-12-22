import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, interval, merge, of, startWith, switchMap } from 'rxjs';
import { ServiceMetrics, SystemStatus, SystemStatusService } from '../../core/admin/system-status.service';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** How often the page asks again. */
const REFRESH_MILLISECONDS = 30_000;

/** What to watch, where to read it and what a bad value looks like. */
export const WATCH_LIST: { signal: string; where: string; bad: string }[] = [
  {
    signal: 'Is each app up?',
    where: 'This page, and Grafana > Overview',
    bad: 'A service shows DOWN, or its answer takes more than a second.',
  },
  {
    signal: 'Are calls failing?',
    where: 'The server errors column, then Logs: search the X-Request-ID shown in the error message',
    bad: 'More than 1% of calls end in a 5xx.',
  },
  {
    signal: 'Is it slow?',
    where: 'The 95th percentile column, and Grafana > Folio Pro SLOs',
    bad: 'Above 1 second for the portfolio and accounts services.',
  },
  {
    signal: 'Is the database healthy?',
    where: 'Database connections here, and Grafana > Resources (pool, memory, garbage collection)',
    bad: 'Connections in use close to the maximum for a long time, or memory near its limit.',
  },
  {
    signal: 'Do the data and AI providers answer?',
    where: 'Grafana > Data and AI providers (calls, 429s, open circuits)',
    bad: 'A provider with many 429s or an open circuit: its data goes stale.',
  },
  {
    signal: 'Does sign in work?',
    where: 'The sign-in numbers here, Sign-in activity, and Grafana > Accounts',
    bad: 'Failed or blocked sign-ins far above the usual: a wrong password storm or an attack.',
  },
  {
    signal: 'Did the scheduled jobs run?',
    where: 'Not measured yet. For now: Logs, search "digest" or "sync"',
    bad: 'No sync line for a day. A last-success metric and alerts are still to build.',
  },
];

/** System status (admin only): which apps are up, how they perform, and what the accounts database holds, refreshed every 30 seconds. */
@Component({
  selector: 'app-admin-status-page',
  standalone: true,
  imports: [BadgeComponent, ErrorBannerComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-status-page.component.html',
  styleUrl: './admin-status-page.component.scss',
})
export class AdminStatusPageComponent implements OnInit {
  private readonly service = inject(SystemStatusService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refresh = new Subject<void>();

  readonly status = signal<SystemStatus | null>(null);
  readonly error = signal('');
  readonly isLoading = signal(true);
  readonly watchList = WATCH_LIST;
  readonly downCount = computed(() => this.status()?.services.filter((service) => service.status === 'DOWN').length ?? 0);
  readonly accountStatuses = computed(() => Object.entries(this.status()?.usage.accountsByStatus ?? {}));

  ngOnInit(): void {
    // Asks now, again every 30 seconds, and whenever Refresh is pressed; a slow answer is dropped when a newer ask starts.
    merge(this.refresh, interval(REFRESH_MILLISECONDS))
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.isLoading.set(true);
          return this.service.getStatus().pipe(
            catchError((failure: unknown) => {
              this.error.set(accountsErrorMessage(failure, 'The system status could not be read.'));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((status) => {
        this.isLoading.set(false);
        if (status) {
          this.error.set('');
          this.status.set(status);
        }
      });
  }

  reload(): void {
    this.refresh.next();
  }

  /** "12 ms", or a dash when the value is missing. */
  millis(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : `${Math.round(value)} ms`;
  }

  perSecond(metrics: ServiceMetrics | null): string {
    const value = metrics?.requestsPerSecond;
    return value === null || value === undefined ? '—' : value.toFixed(value < 10 ? 2 : 1);
  }

  percent(metrics: ServiceMetrics | null): string {
    const value = metrics?.serverErrorRatio;
    return value === null || value === undefined ? '—' : `${(value * 100).toFixed(2)}%`;
  }

  memory(metrics: ServiceMetrics | null): string {
    if (metrics?.heapUsedMegabytes == null) {
      return '—';
    }
    const used = Math.round(metrics.heapUsedMegabytes);
    return metrics.heapMaxMegabytes ? `${used} of ${Math.round(metrics.heapMaxMegabytes)} MB` : `${used} MB`;
  }

  pool(metrics: ServiceMetrics | null): string {
    if (metrics?.databaseConnectionsActive == null) {
      return '—';
    }
    return metrics.databaseConnectionsMax
      ? `${Math.round(metrics.databaseConnectionsActive)} of ${Math.round(metrics.databaseConnectionsMax)}`
      : `${Math.round(metrics.databaseConnectionsActive)}`;
  }

  uptime(metrics: ServiceMetrics | null): string {
    const seconds = metrics?.uptimeSeconds;
    if (seconds === null || seconds === undefined) {
      return '—';
    }
    if (seconds < 3600) {
      return `${Math.round(seconds / 60)} min`;
    }
    return seconds < 86_400 ? `${(seconds / 3600).toFixed(1)} h` : `${(seconds / 86_400).toFixed(1)} days`;
  }

  /** The tone of the error figure: more than 1% of calls failing is a warning, more than 5% is bad. */
  errorTone(metrics: ServiceMetrics | null): 'neutral' | 'warning' | 'negative' {
    const ratio = metrics?.serverErrorRatio ?? 0;
    return ratio > 0.05 ? 'negative' : ratio > 0.01 ? 'warning' : 'neutral';
  }
}
