import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { SIZE_NAMES, allocateBySize } from '../../dashboard/size-allocation-calculations';
import { SizePicks } from '../../dashboard/size-picks';
import { PortfolioGoals, TargetSize, typedPercent } from './portfolio-goals';

const SIZES: readonly TargetSize[] = ['LARGE', 'MID', 'SMALL'];
/** Closer than this, in percent points, is on target. */
const TOLERANCE = 1;

/** The person's target share per company size beside the real one, and the amount between them. */
@Component({
  selector: 'app-target-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="target-heading">
      <h3 id="target-heading">Target vs actual</h3>
      <p>Type the share you want in each size. The amounts assume you move money between holdings, without adding any.</p>
      <div class="fields">
        @for (row of rows(); track row.size) {
          <label>
            {{ row.name }} target %
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              inputmode="decimal"
              [value]="row.target ?? ''"
              (change)="setTarget(row.size, $event)"
            />
          </label>
        }
      </div>
      <ul>
        @for (row of rows(); track row.size) {
          <li>
            <div class="line">
              <span
                ><strong>{{ row.name }}</strong> {{ share(row.share) }}{{ row.target === null ? '' : ' of ' + share(row.target) }}</span
              >
              <span class="number">{{ row.advice }}</span>
            </div>
            <div class="track" aria-hidden="true">
              <span class="fill" [style.width.%]="row.share"></span>
              @if (row.target !== null) {
                <span class="goal" [style.left.%]="row.target"></span>
              }
            </div>
          </li>
        }
      </ul>
      @if (targetSum() > 100) {
        <p class="note text-danger" role="status">Your targets add up to {{ share(targetSum()) }}. Lower them to 100% or less.</p>
      }
      @if (unknownShare() > 0) {
        <p class="note">
          {{ share(unknownShare()) }} has no size yet and counts for none of the three, so the amounts are too high until you pick sizes
          under <strong>By company size</strong>.
        </p>
      }
    </section>
  `,
  styleUrl: './insight-card.scss',
  styles: `
    .goal {
      position: absolute;
      top: -3px;
      bottom: -3px;
      width: 3px;
      background: var(--color-accent);
      transform: translateX(-50%);
    }
  `,
})
export class TargetCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly holdings = input.required<readonly HoldingRow[]>();

  protected readonly share = formatShare;
  private readonly goals = inject(PortfolioGoals);
  private readonly factsStore = inject(HoldingFactsStore);
  private readonly picks = inject(SizePicks);
  private readonly mask = injectAmountMask();
  private readonly allocation = computed(() =>
    allocateBySize(this.market(), this.holdings(), 'currentValue', {
      facts: this.factsStore.of(this.market()).facts(),
      etfTypes: this.factsStore.of(this.market()).etfTypes(),
      etfSplits: this.factsStore.of(this.market()).etfSplits(),
      picked: this.picks.of(this.market()),
    }),
  );
  protected readonly rows = computed(() => {
    const { total, slices } = this.allocation();
    const { targets } = this.goals.of(this.market());
    return SIZES.map((size) => {
      const share = slices.find((slice) => slice.size === size)?.share ?? 0;
      const target = targets[size] ?? null;
      return { size, name: SIZE_NAMES[size], share, target, advice: this.advice(share, target, total) };
    });
  });
  protected readonly targetSum = computed(() => this.rows().reduce((sum, { target }) => sum + (target ?? 0), 0));
  protected readonly unknownShare = computed(() => this.allocation().slices.find(({ size }) => size === null)?.share ?? 0);

  protected setTarget(size: TargetSize, event: Event): void {
    const field = event.target as HTMLInputElement;
    const { [size]: before, ...others } = this.goals.of(this.market()).targets;
    const typed = field.value === '' ? null : (typedPercent(field.value) ?? before ?? null);
    field.value = typed === null ? '' : String(typed);
    this.goals.change(this.market(), { targets: typed === null ? others : { ...others, [size]: typed } });
  }

  private advice(share: number, target: number | null, total: number): string {
    if (target === null) {
      return 'No target';
    }
    const gap = target - share;
    if (Math.abs(gap) < TOLERANCE) {
      return 'On target';
    }
    return `${gap > 0 ? 'Add' : 'Trim'} about ${this.mask(formatMoney((Math.abs(gap) / 100) * total, currencyOf(this.market())))}`;
  }
}
