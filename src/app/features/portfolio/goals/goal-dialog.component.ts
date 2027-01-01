import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../../core/http/api-error';
import { Goal, GoalRequest, GoalsService } from '../../../core/portfolio/goals.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../../shared/ui/error-banner.component';
import { MarketToggleComponent } from '../../../shared/ui/market-toggle.component';
import { formatMoney, parseDecimal } from '../../dashboard/dashboard-format';
import { localDay } from '../../mutual-funds/mf-entry';
import { GoalAsset, linkKey } from './goal-progress';

/** Adds or changes a goal and chooses the holdings that count for it. */
@Component({
  selector: 'app-goal-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent, MarketToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goal-dialog.component.html',
  styleUrl: './goal-dialog.component.scss',
})
export class GoalDialogComponent implements OnInit {
  readonly markets = input.required<readonly WatchlistMarket[]>();
  /** Null for a new goal. */
  readonly goal = input.required<Goal | null>();
  /** All goals, to show what already counts for another one. */
  readonly goals = input.required<readonly Goal[]>();
  readonly assets = input.required<Record<WatchlistMarket, GoalAsset[]>>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly today = localDay();
  protected readonly name = signal('');
  protected readonly amount = signal('');
  protected readonly date = signal('');
  protected readonly market = signal<WatchlistMarket>('US');
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly options = computed(() => {
    const takenBy = new Map(
      this.goals()
        .filter((other) => other.country === this.market() && other.id !== this.goal()?.id)
        .flatMap((other) => other.links.map((link): [string, string] => [linkKey(link), other.name])),
    );
    const held = this.assets()[this.market()];
    return held
      .map((asset) => ({ key: linkKey(asset), asset, takenBy: takenBy.get(linkKey(asset)) ?? null }))
      .sort((first, second) => (second.asset.value ?? 0) - (first.asset.value ?? 0));
  });

  private readonly goalsService = inject(GoalsService);
  private readonly mask = injectAmountMask();
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const goal = this.goal();
    this.market.set(goal?.country ?? this.markets()[0]);
    if (goal) {
      this.name.set(goal.name);
      this.amount.set(String(goal.targetAmount));
      this.date.set(goal.targetDate);
      this.chosen.set(new Set(goal.links.map(linkKey)));
    }
  }

  protected textOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected setMarket(market: WatchlistMarket): void {
    if (market === this.market()) {
      return;
    }
    this.market.set(market);
    this.chosen.set(new Set());
  }

  protected toggle(key: string): void {
    this.chosen.update((keys) => {
      const next = new Set(keys);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  }

  protected valueText(asset: GoalAsset): string {
    return asset.value === null ? 'no value yet' : this.mask(formatMoney(asset.value, this.currency()));
  }

  protected save(event: Event): void {
    event.preventDefault();
    const request = this.read();
    if (this.saving() || !request) {
      return;
    }
    this.saving.set(true);
    const goal = this.goal();
    (goal ? this.goalsService.updateGoal(goal.id, request) : this.goalsService.createGoal(request))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.saved.emit(),
        error: (failure: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(failure, 'Your goal could not be saved.'));
        },
      });
  }

  private read(): GoalRequest | null {
    const name = this.name().trim();
    const targetAmount = parseDecimal(this.amount(), 15, 2);
    const targetDate = this.date();
    this.error.set(
      !name
        ? 'Enter a name, such as House.'
        : !targetAmount || targetAmount < 1
          ? 'Enter the amount you need, 1 or more with at most 2 decimals.'
          : !targetDate || (targetDate <= this.today && targetDate !== this.goal()?.targetDate)
            ? 'Choose a date after today.'
            : '',
    );
    if (this.error() || !targetAmount) {
      return null;
    }
    // A chosen holding that was sold stays linked: it counts again when it is bought again.
    const links = [...this.chosen()].map((key) => {
      const split = key.indexOf(':');
      return { kind: key.slice(0, split) as 'HOLDING' | 'FUND', reference: key.slice(split + 1) };
    });
    return { country: this.market(), name, targetAmount, targetDate, links };
  }
}
