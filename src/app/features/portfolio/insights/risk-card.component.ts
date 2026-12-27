import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatShare } from '../../dashboard/dashboard-format';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { ValuedHolding, marketRisk, rangePercent } from './insight-calculations';

/** How strongly the holdings move with the market, and where each price sits in its 52-week range. */
@Component({
  selector: 'app-risk-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="risk-heading">
      <h3 id="risk-heading">Risk level</h3>
      @if (market() === 'India') {
        <p>How strongly India stocks move with the market (beta) is not available.</p>
      } @else if (risk().beta === null) {
        <p>No beta is known for these holdings yet.</p>
      } @else {
        <p>
          Beta <strong>{{ risk().beta!.toFixed(2) }}</strong>: when the market moves 1%, these holdings have tended to move about
          {{ risk().beta!.toFixed(1) }}%. It covers {{ share(risk().covered) }} of the value.
          @if (risk().leftOut.length) {
            Left out, no reliable beta: {{ risk().leftOut.join(', ') }}.
          }
        </p>
      }
      <ul>
        @for (row of ranges(); track row.symbol) {
          <li>
            <div class="line">
              <strong>{{ row.symbol }}</strong>
              <span class="number">{{ row.text }}</span>
            </div>
            @if (row.position !== null) {
              <div class="track" aria-hidden="true"><span class="dot" [style.left.%]="row.position"></span></div>
            }
          </li>
        }
      </ul>
      <p class="note">Each line runs from the 52-week low (left) to the 52-week high (right).</p>
    </section>
  `,
  styleUrl: './insight-card.scss',
  styles: `
    ul {
      gap: 7px;
    }
    .track {
      height: 4px;
      margin-inline: 6px;
    }
    .dot {
      position: absolute;
      top: 50%;
      width: 12px;
      height: 12px;
      border: 2px solid var(--color-surface);
      border-radius: 50%;
      background: var(--color-primary);
      transform: translate(-50%, -50%);
    }
  `,
})
export class RiskCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly holdings = input.required<readonly ValuedHolding[]>();
  /** The same holdings with their prices. */
  readonly rows = input.required<readonly HoldingRow[]>();

  protected readonly share = formatShare;
  private readonly factsStore = inject(HoldingFactsStore);
  private readonly facts = computed(() => this.factsStore.of(this.market()).facts());
  protected readonly risk = computed(() => marketRisk(this.holdings(), this.facts()));
  protected readonly ranges = computed(() =>
    this.holdings().map(({ symbol }) => {
      const price = this.rows().find(({ holding }) => holding.symbol === symbol)?.price ?? null;
      const position = rangePercent(price, this.facts().get(symbol));
      return { symbol, position, text: position === null ? 'Range not known' : `${position.toFixed(0)}% of the way up` };
    }),
  );
}
