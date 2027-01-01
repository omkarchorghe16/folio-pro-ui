import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { JobsService, ScheduledJob } from '../../core/admin/jobs.service';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Scheduled jobs (admin only): an on and off switch for each, all off until switched on, what it does, and how its last runs went. */
@Component({
  selector: 'app-admin-jobs-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppDatePipe, ErrorBannerComponent, FormsModule, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Scheduled jobs</h1>
            <p>
              A job runs at its times only while it is on. All are off until you switch them on. While a job is off, its data gets older
              until you press its Run now button on the <a routerLink="/admin">Admin page</a>, which always works.
            </p>
          </div>
        </div>
        @if (error()) {
          <app-error-banner [message]="error()" />
        }
        @if (jobs(); as list) {
          <section class="card jobs" aria-label="Jobs">
            @for (item of list; track item.job) {
              <label class="job" [attr.for]="'job-' + item.job">
                <span class="job-row">
                  <input
                    type="checkbox"
                    [id]="'job-' + item.job"
                    [ngModel]="item.enabled"
                    (ngModelChange)="toggle(item, $event)"
                    [disabled]="busy()"
                  />
                  {{ item.title }}
                </span>
                <small>{{ item.description }}</small>
                <small>Runs: {{ item.schedule }}</small>
                <small [class.failed]="item.lastRunOk === false">
                  Last run by its schedule: {{ item.lastRunAt ? (item.lastRunAt | appDate: 'dateTime') : '—' }}
                  @if (item.lastRunOk === false) {
                    (failed)
                  }
                </small>
                <small [class.failed]="item.lastManualRunOk === false">
                  Last run by hand: {{ item.lastManualRunAt ? (item.lastManualRunAt | appDate: 'dateTime') : '—' }}
                  @if (item.lastManualRunOk === false) {
                    (failed)
                  }
                </small>
              </label>
            }
            @if (saved()) {
              <p class="saved" role="status">Saved.</p>
            }
          </section>
        } @else if (!error()) {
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
    .jobs {
      display: grid;
      gap: 18px;
      max-width: 760px;
      padding: 22px;
    }
    .job {
      display: grid;
      gap: 4px;
      color: var(--color-text-muted);
    }
    .job-row {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--color-text);
      font-size: 0.95rem;
    }
    .failed {
      color: var(--color-danger-text);
    }
    .saved {
      margin: 0;
      color: var(--color-positive-text);
    }
  `,
})
export class AdminJobsPageComponent implements OnInit {
  private readonly service = inject(JobsService);

  protected readonly jobs = signal<ScheduledJob[] | null>(null);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.load();
  }

  protected toggle(item: ScheduledJob, enabled: boolean): void {
    // Follow the box at once, so putting the old value back after a failure is a change that Angular shows.
    const before = this.jobs();
    this.jobs.update((jobs) => jobs && jobs.map((job) => (job === item ? { ...job, enabled } : job)));
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    this.service.setEnabled(item.job, enabled).subscribe({
      next: (jobs) => {
        this.jobs.set(jobs);
        this.busy.set(false);
        this.saved.set(true);
      },
      error: (failure: unknown) => {
        this.jobs.set(before);
        this.busy.set(false);
        this.error.set(accountsErrorMessage(failure, 'The change could not be saved. Try again.'));
        this.load();
      },
    });
  }

  private load(): void {
    this.service.getJobs().subscribe({
      next: (jobs) => this.jobs.set(jobs),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The scheduled jobs could not be loaded.')),
    });
  }
}
