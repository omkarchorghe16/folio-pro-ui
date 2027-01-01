import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { MISSING, formatMoney, formatShare } from './dashboard-format';
import { EtfEstimateComponent } from './etf-estimate.component';
import { HoldingFactsStore } from './holding-facts-store';
import { AllocationBasis, HoldingsState } from './sector-allocation-calculations';
import { SIZE_NAMES, SizeGroup, SizeSlice, allocateBySize } from './size-allocation-calculations';
import { SizePicks } from './size-picks';

/** One country's stocks and ETFs by the size of the companies: large, mid and small cap. */
@Component({
  selector: 'app-size-allocation-card',
  standalone: true,
  imports: [EtfEstimateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './size-allocation-card.component.html',
  styleUrls: ['./sector-allocation-card.component.scss', './size-allocation-card.component.scss'],
})
export class SizeAllocationCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly state = input<HoldingsState | null>(null);
  readonly basis = input.required<AllocationBasis>();

  protected readonly missing = MISSING;
  protected readonly choices = Object.entries(SIZE_NAMES).map(([size, name]) => ({ size, name }));
  protected readonly headingId = computed(() => `sizes-${this.market().toLowerCase()}`);
  protected readonly currency = computed(() => currencyOf(this.market()));

  private readonly factsStore = inject(HoldingFactsStore);
  private readonly picks = inject(SizePicks);
  private readonly mask = injectAmountMask();
  protected readonly allocation = computed(() =>
    allocateBySize(this.market(), this.state()?.rows ?? [], this.basis(), {
      facts: this.factsStore.of(this.market()).facts(),
      etfTypes: this.factsStore.of(this.market()).etfTypes(),
      etfSplits: this.factsStore.of(this.market()).etfSplits(),
      picked: this.picks.of(this.market()),
    }),
  );
  protected readonly unknown = computed(() => this.allocation().slices.find(({ size }) => size === null) ?? null);
  protected readonly emptyText = computed(() => {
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
  protected readonly limits = computed(() =>
    this.market() === 'US'
      ? 'Large: from 10 billion dollars. Mid: from 2 billion. Small: below.'
      : 'Large: from about ₹1.06 lakh crore. Mid: from about ₹33,600 crore. Small: below (AMFI, June 2026).',
  );

  protected nameOf({ size }: SizeSlice): string {
    return size ? SIZE_NAMES[size] : 'Size not set';
  }

  protected symbols({ holdings }: SizeSlice): string {
    return holdings.map(({ symbol }) => symbol).join(', ') || 'None';
  }

  protected pickedFor(symbol: string): SizeGroup | '' {
    return this.picks.of(this.market())[symbol] ?? '';
  }

  protected pick(symbol: string, event: Event): void {
    this.picks.pick(this.market(), symbol, ((event.target as HTMLSelectElement).value || null) as SizeGroup | null);
  }

  protected money(value: number): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  protected percent(share: number): string {
    return formatShare(share);
  }
}
