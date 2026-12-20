import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, expand, switchMap, timer } from 'rxjs';
import { MfSyncStatus } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const CHECK_WHILE_RUNNING_MILLISECONDS = 30_000;

/**
 * How the Groww sync stands. While Groww's 429 pause lasts it says so and until when, so nobody starts a sync that would
 * only be refused (the backend never retries a 429). Checks again every 30 seconds while a sync runs.
 */
@Component({
  selector: 'app-mf-sync-status',
  standalone: true,
  imports: [AppDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status(); as s) {
      @if (s.pausedUntil) {
        <p class="research-error" role="alert">
          <strong>Groww limit reached.</strong> {{ s.message }} Do not start another sync before {{ s.pausedUntil | appDate: 'dateTime' }}.
        </p>
      } @else if (s.running) {
        <p class="research-note" role="status">
          Syncing mutual funds from Groww…
          @if (s.lastRun; as run) {
            {{ run.fundsListed }} listed, {{ run.detailsFetched }} with details so far.
          }
          The list below fills in as it goes.
        </p>
      } @else if (!s.fundCount) {
        <p class="research-note" role="status">
          No mutual funds are saved yet. {{ s.message }} Start the first sync from the Admin page (Mutual fund sync); it takes about an
          hour.
        </p>
      } @else if (failed()) {
        <p class="research-error" role="status">{{ s.message }}</p>
      }
    }
  `,
})
export class MfSyncStatusComponent {
  readonly status = signal<MfSyncStatus | null>(null);
  readonly failed = computed(() => ['FAILED', 'INTERRUPTED'].includes(this.status()?.lastRun?.status ?? ''));
  /** Emits when a running sync has finished, so the page can load the new data. */
  readonly finished = output<void>();

  constructor() {
    const service = inject(MutualFundService);
    // A missing status only hides the line: the page's own loading errors say what is wrong.
    const check$ = service.getSyncStatus().pipe(catchError(() => EMPTY));
    check$
      .pipe(
        expand((status) => (status.running ? timer(CHECK_WHILE_RUNNING_MILLISECONDS).pipe(switchMap(() => check$)) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe((status) => {
        const wasRunning = this.status()?.running;
        this.status.set(status);
        if (wasRunning && !status.running) {
          this.finished.emit();
        }
      });
  }
}
