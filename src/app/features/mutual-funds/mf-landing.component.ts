import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MfAmc, MfFundRow } from '../../core/mutual-funds/mutual-fund.models';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { crore, percent, trend } from './mf-view';

/** What the page shows before a category or fund is picked: favorite funds, the largest funds and fund houses. */
@Component({
  selector: 'app-mf-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-landing.component.html',
})
export class MfLandingComponent {
  readonly favoriteFunds = input<MfFundRow[]>([]);
  /** The fund houses, largest first; the first ten are shown. */
  readonly amcs = input<MfAmc[]>([]);
  readonly fundOpened = output<string>();
  readonly amcOpened = output<MfAmc>();

  readonly topFunds = signal<MfFundRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly crore = crore;
  readonly percent = percent;
  readonly trend = trend;

  constructor() {
    inject(MutualFundService)
      .getTopFunds(10)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (funds) => {
          this.loading.set(false);
          this.topFunds.set(funds);
        },
        error: (failure: unknown) => {
          this.loading.set(false);
          this.error.set(researchErrorMessage(failure, 'The top funds could not be loaded.'));
        },
      });
  }

  topAmcs(): MfAmc[] {
    return this.amcs().slice(0, 10);
  }
}
