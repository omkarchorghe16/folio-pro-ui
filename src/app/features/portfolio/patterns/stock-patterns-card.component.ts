import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney } from '../../dashboard/dashboard-format';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { HoldingsState, allocateBySector } from '../../dashboard/sector-allocation-calculations';
import { sectorPartsOf } from '../../dashboard/sector-parts';
import { toBaskets, toSlice } from '../holdings/holding-overlap';
import { SoldStock } from '../holdings/stock-sale-calculations';
import { PortfolioGoals } from '../insights/portfolio-goals';
import { basketPairs } from '../mutual-funds/fund-overlap';
import { PatternsCardComponent } from './patterns-card.component';
import { stockPatterns } from './stock-patterns';

/** The patterns in one country's stocks and ETFs; shown once something is held or sold. */
@Component({
  selector: 'app-stock-patterns-card',
  standalone: true,
  imports: [PatternsCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isReady()) {
      <app-patterns-card
        [headingId]="headingId()"
        intro="Common mistakes with stocks and ETFs, checked against yours."
        [patterns]="patterns()"
      ></app-patterns-card>
    }
  `,
})
export class StockPatternsCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly state = input.required<HoldingsState>();
  readonly sold = input.required<readonly SoldStock[]>();

  private readonly factsStore = inject(HoldingFactsStore);
  private readonly goals = inject(PortfolioGoals);
  private readonly mask = injectAmountMask();

  protected readonly headingId = computed(() => `stock-patterns-${this.market().toLowerCase()}`);
  protected readonly isReady = computed(() => !this.state().loading && (this.state().rows.length > 0 || this.sold().length > 0));
  protected readonly patterns = computed(() => {
    const { rows } = this.state();
    const { etfSplits, etfTypes } = this.factsStore.of(this.market());
    const sources = { etfSplits: etfSplits(), etfTypes: etfTypes() };
    const { maxHolding, maxSector } = this.goals.of(this.market());
    return stockPatterns({
      market: this.market(),
      rows,
      sold: this.sold(),
      sectors: allocateBySector(rows, 'currentValue', (row) => sectorPartsOf(this.market(), row, sources)).slices.map((slice) =>
        toSlice(slice.name, slice),
      ),
      pairs: this.market() === 'US' ? basketPairs(toBaskets(rows, this.factsStore.usEtfContents().etfs).baskets) : [],
      maxHolding,
      maxSector,
      money: (amount) => this.mask(formatMoney(amount, currencyOf(this.market()))),
    });
  });
}
