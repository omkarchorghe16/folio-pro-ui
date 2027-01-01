import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../../core/http/api-error';
import { Goal, GoalsService } from '../../../core/portfolio/goals.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { HoldingsState } from '../../dashboard/sector-allocation-calculations';
import { FundPortfolioStore } from '../mutual-funds/fund-portfolio-store';
import { GoalDialogComponent } from './goal-dialog.component';
import { GoalAsset, fundAssets, goalProgress, holdingAssets, timeLeftText } from './goal-progress';

/** What the person saves for, such as a house, and how far the holdings that count for it have come. */
@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [AppDatePipe, ConfirmDialogComponent, GoalDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goals.component.html',
  styleUrl: './goals.component.scss',
})
export class GoalsComponent implements OnInit {
  readonly markets = input.required<readonly WatchlistMarket[]>();
  readonly states = input.required<Partial<Record<WatchlistMarket, HoldingsState>>>();
  /** Mutual funds count only for who may see them. */
  readonly showsFunds = input(false);

  protected readonly goals = signal<Goal[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  /** The goal in the popup, 'new' for one to add, null while it is closed. */
  protected readonly edited = signal<Goal | 'new' | null>(null);
  protected readonly toDelete = signal<Goal | null>(null);
  protected readonly share = formatShare;
  protected readonly timeLeft = timeLeftText;

  private readonly goalsService = inject(GoalsService);
  private readonly funds = inject(FundPortfolioStore);
  private readonly mask = injectAmountMask();
  private readonly destroyRef = inject(DestroyRef);

  protected readonly assets = computed<Record<WatchlistMarket, GoalAsset[]>>(() => ({
    US: holdingAssets(this.states().US?.rows ?? []),
    India: [...holdingAssets(this.states().India?.rows ?? []), ...(this.showsFunds() ? fundAssets(this.funds.held()) : [])],
  }));
  protected readonly shown = computed(() =>
    this.goals()
      .filter(({ country }) => this.markets().includes(country))
      .map((goal) => ({ goal, progress: goalProgress(goal, this.assets()[goal.country], new Date()) })),
  );
  /** Values are still on their way, so a holding without one may get it. */
  protected readonly pricing = computed(
    () => this.markets().some((market) => this.states()[market]?.loading || this.states()[market]?.pricing) || this.funds.loadingFunds(),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.goalsService
      .listGoals()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (goals) => {
          this.goals.set(goals);
          this.loading.set(false);
        },
        error: (failure: unknown) => {
          this.loading.set(false);
          this.error.set(apiErrorMessage(failure, 'Your goals could not be loaded.'));
        },
      });
  }

  protected money(value: number, country: WatchlistMarket): string {
    return this.mask(formatMoney(value, currencyOf(country)));
  }

  protected bar(percent: number): number {
    return Math.round(Math.min(100, percent));
  }

  protected onSaved(): void {
    this.edited.set(null);
    this.load();
  }

  protected confirmDelete(): void {
    const goal = this.toDelete();
    this.toDelete.set(null);
    if (!goal) {
      return;
    }
    this.goalsService
      .deleteGoal(goal.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.goals.update((all) => all.filter(({ id }) => id !== goal.id)),
        error: (failure: unknown) => this.error.set(apiErrorMessage(failure, 'The goal could not be deleted.')),
      });
  }
}
