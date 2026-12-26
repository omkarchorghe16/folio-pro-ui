import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertsService } from '../../core/admin/alerts.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Alerts (admin only): what went wrong in the last seven days, what to do about it, and when the last backup was made. */
@Component({
  selector: 'app-admin-alerts-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppDatePipe, BadgeComponent, ErrorBannerComponent, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Alerts</h1>
            <p>
              What went wrong in the last 7 days: a service down, many errors, a missing backup, a failed job or a data provider that keeps
              failing. Checked every 15 seconds; this page reads it every minute.
            </p>
          </div>
        </div>
        @if (alerts.failed()) {
          <app-error-banner message="The alerts could not be loaded. Try again in a minute." />
        }
        @if (alerts.latest(); as latest) {
          @if (!latest.available) {
            <app-error-banner message="Prometheus does not answer, so nothing is being checked. Alerts may be missing." />
          }
          <p class="backup">
            Last database backup: {{ latest.lastBackup ? (latest.lastBackup.finishedAt | appDate: 'dateTime') : '—' }}{{ size() }}
          </p>
          @for (alert of latest.alerts; track alert.kind + alert.subject + alert.startedAt) {
            <article class="card alert">
              <h2>
                {{ alert.title }}
                @if (alert.endedAt) {
                  <app-badge>Over</app-badge>
                } @else {
                  <app-badge [tone]="alert.severity === 'critical' ? 'negative' : 'warning'">Going on</app-badge>
                }
                @if (alert.unread) {
                  <app-badge tone="info">New</app-badge>
                }
              </h2>
              <p>
                Since {{ alert.startedAt | appDate: 'dateTime' }}
                @if (alert.endedAt) {
                  until {{ alert.endedAt | appDate: 'dateTime' }}
                }
              </p>
              @if (!alert.endedAt && alert.advice) {
                <p>{{ alert.advice }}</p>
              }
            </article>
          } @empty {
            @if (latest.available) {
              <p class="card alert" role="status">No alerts in the last 7 days.</p>
            }
          }
          @if (alerts.unread()) {
            <button type="button" class="secondary-button" (click)="markSeen()">Mark all as seen</button>
          }
        } @else if (!alerts.failed()) {
          <p role="status">Loading…</p>
        }
      </div>
    </app-shell>
  `,
  styles: `
    .back-link {
      display: inline-block;
      margin-bottom: 10px;
      color: var(--color-link);
      font-size: 0.8rem;
    }
    .alert {
      display: grid;
      gap: 6px;
      max-width: 760px;
      margin-bottom: 12px;
      padding: 16px 20px;
    }
    h2 {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 1rem;
    }
    p {
      margin: 0;
      font-size: 0.88rem;
    }
    .backup {
      margin-bottom: 14px;
      color: var(--color-text-muted);
    }
  `,
})
export class AdminAlertsPageComponent implements OnInit {
  protected readonly alerts = inject(AlertsService);
  protected readonly size = computed(() => {
    const backup = this.alerts.latest()?.lastBackup;
    return backup ? ` (${Math.round(backup.sizeBytes / 1024 / 1024)} MB)` : '';
  });

  ngOnInit(): void {
    this.alerts.refresh();
  }

  protected markSeen(): void {
    this.alerts.markSeen().subscribe({ error: () => this.alerts.failed.set(true) });
  }
}
