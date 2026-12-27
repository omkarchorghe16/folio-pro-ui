import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { ValuedHolding, groupHoldings } from './insight-calculations';
import { PortfolioGoals, typedPercent } from './portfolio-goals';

type Limit = 'maxHolding' | 'maxSector';

/** Holdings and sectors above the limits the person set. */
@Component({
  selector: 'app-concentration-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="concentration-heading">
      <h3 id="concentration-heading">Concentration check</h3>
      <p>
        The largest holding is <strong>{{ share(holdings()[0].share) }}</strong>, the five largest together
        <strong>{{ share(topFive()) }}</strong>.
      </p>
      <div class="fields">
        <label>
          Most in one holding %
          <input type="number" min="1" max="100" [value]="limits().maxHolding" (change)="setLimit('maxHolding', $event)" />
        </label>
        <label>
          Most in one sector %
          <input type="number" min="1" max="100" [value]="limits().maxSector" (change)="setLimit('maxSector', $event)" />
        </label>
      </div>
      <ul>
        @for (item of over(); track item.kind + item.name) {
          <li class="line">
            <span
              ><strong>{{ item.name }}</strong> {{ item.kind }}, {{ share(item.share) }}</span
            >
            <span class="number">{{ item.excess }} above the limit</span>
          </li>
        } @empty {
          <li>Nothing is above your limits.</li>
        }
      </ul>
    </section>
  `,
  styleUrl: './insight-card.scss',
})
export class ConcentrationCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly holdings = input.required<readonly ValuedHolding[]>();

  protected readonly share = formatShare;
  private readonly goals = inject(PortfolioGoals);
  private readonly mask = injectAmountMask();
  protected readonly limits = computed(() => this.goals.of(this.market()));
  protected readonly topFive = computed(() =>
    this.holdings()
      .slice(0, 5)
      .reduce((sum, { share }) => sum + share, 0),
  );
  protected readonly over = computed(() => {
    const { maxHolding, maxSector } = this.limits();
    const single = this.holdings().map(({ symbol, share, value }) => ({ kind: 'holding', name: symbol, share, value, limit: maxHolding }));
    const sectors = groupHoldings(this.holdings(), ({ sector }) => sector).map(({ name, share, value }) => ({
      kind: 'sector',
      name,
      share,
      value,
      limit: maxSector,
    }));
    return [...single, ...sectors]
      .filter(({ share, limit }) => share > limit)
      .map((item) => ({
        ...item,
        excess: this.mask(formatMoney(item.value * (1 - item.limit / item.share), currencyOf(this.market()))),
      }));
  });

  protected setLimit(limit: Limit, event: Event): void {
    const field = event.target as HTMLInputElement;
    const typed = typedPercent(field.value) || this.limits()[limit];
    field.value = String(typed);
    this.goals.change(this.market(), { [limit]: typed });
  }
}
