import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { ValuedHolding } from './insight-calculations';

/** Gain or loss of each holding, best first, as bars left and right of zero. */
@Component({
  selector: 'app-gains-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="gains-heading">
      <h3 id="gains-heading">Gain and loss by holding</h3>
      <p>
        All together <strong [class]="gain(total())">{{ money(total()) }}</strong>. Losses go left, gains go right.
      </p>
      <ul>
        @for (row of rows(); track row.symbol) {
          <li>
            <div class="line">
              <strong>{{ row.symbol }}</strong>
              <span class="number" [class]="gain(row.profit)">{{ money(row.profit) }} ({{ percent(row.profitPercent) }})</span>
            </div>
            <div class="track" aria-hidden="true">
              <span class="fill" [class.loss]="row.profit < 0" [style.left.%]="row.left" [style.width.%]="row.width"></span>
            </div>
          </li>
        }
      </ul>
    </section>
  `,
  styleUrl: './insight-card.scss',
  styles: `
    ul {
      gap: 7px;
    }
    .fill {
      background: var(--color-positive);
    }
    .fill.loss {
      background: var(--color-negative);
    }
    .track::after {
      position: absolute;
      inset: -2px auto -2px 50%;
      width: 1px;
      background: var(--color-text-muted);
      content: '';
    }
  `,
})
export class GainsCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly holdings = input.required<readonly ValuedHolding[]>();

  protected readonly percent = formatSignedPercent;
  protected readonly gain = gainClass;
  private readonly mask = injectAmountMask();
  protected readonly total = computed(() => this.holdings().reduce((sum, { profit }) => sum + profit, 0));
  protected readonly rows = computed(() => {
    const largest = Math.max(...this.holdings().map(({ profit }) => Math.abs(profit)), 1);
    return [...this.holdings()]
      .sort((first, second) => second.profit - first.profit)
      .map((holding) => {
        const width = (Math.abs(holding.profit) / largest) * 50;
        return { ...holding, width, left: holding.profit < 0 ? 50 - width : 50 };
      });
  });

  protected money(value: number): string {
    return this.mask(formatSignedMoney(value, currencyOf(this.market())));
  }
}
