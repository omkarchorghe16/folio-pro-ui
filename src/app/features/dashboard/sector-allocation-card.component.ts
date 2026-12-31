import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { MISSING, formatMoney, formatShare } from './dashboard-format';
import { AllocationBasis, HoldingsState, allocateBySector } from './sector-allocation-calculations';

const SECTORS_SHOWN = 8;

/** One country's stocks and ETFs by sector, as ranked bars. A sector opens to the stocks in it. */
@Component({
  selector: 'app-sector-allocation-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-allocation-card.component.html',
  styleUrl: './sector-allocation-card.component.scss',
})
export class SectorAllocationCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly state = input<HoldingsState | null>(null);
  readonly basis = input.required<AllocationBasis>();

  readonly missing = MISSING;
  readonly sectorsShown = SECTORS_SHOWN;
  readonly showAll = signal(false);
  readonly currency = computed(() => currencyOf(this.market()));
  readonly headingId = computed(() => `sectors-${this.market().toLowerCase()}`);
  readonly allocation = computed(() => allocateBySector(this.state()?.rows ?? [], this.basis()));
  readonly largest = computed(() => this.allocation().slices.at(0) ?? null);
  readonly shownSlices = computed(() => (this.showAll() ? this.allocation().slices : this.allocation().slices.slice(0, SECTORS_SHOWN)));
  readonly emptyText = computed(() => {
    const state = this.state();
    if (state?.failed) {
      return 'Not available.';
    }
    if (!state || state.loading) {
      return 'Loading…';
    }
    return state.rows.length
      ? 'No amounts to show yet.'
      : `No ${this.market()} stocks or ETFs yet. Add them in the ${this.market()} holdings tab.`;
  });

  private readonly mask = injectAmountMask();

  money(value: number): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  percent(share: number): string {
    return formatShare(share);
  }

  symbols(holdings: readonly { symbol: string }[]): string {
    return holdings.map((holding) => holding.symbol).join(', ');
  }
}
