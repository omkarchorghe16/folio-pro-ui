import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { MarketToggleComponent } from '../../../shared/ui/market-toggle.component';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { PortfolioGrowthChartComponent } from '../../dashboard/portfolio-growth-chart.component';
import { CountryPortfolio } from '../../dashboard/portfolio-store';
import { HoldingsState } from '../../dashboard/sector-allocation-calculations';
import { ConcentrationCardComponent } from './concentration-card.component';
import { GainsCardComponent } from './gains-card.component';
import { valuedHoldings } from './insight-calculations';
import { MapCardComponent } from './map-card.component';
import { MarketComparisonCardComponent } from './market-comparison-card.component';
import { RiskCardComponent } from './risk-card.component';
import { TargetCardComponent } from './target-card.component';
import { ThemeCardComponent } from './theme-card.component';

/** The cards of the Rebalance tab, or those of the Performance and risk tab. */
export type InsightView = 'rebalance' | 'performance';

/** Views of one country's stocks and ETFs that help to decide what to rebalance. Both tabs keep the chosen country. */
@Component({
  selector: 'app-portfolio-insights',
  standalone: true,
  imports: [
    ConcentrationCardComponent,
    GainsCardComponent,
    MapCardComponent,
    MarketComparisonCardComponent,
    MarketToggleComponent,
    PortfolioGrowthChartComponent,
    RiskCardComponent,
    TargetCardComponent,
    ThemeCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-insights.component.html',
  styleUrls: ['./insight-card.scss', './portfolio-insights.component.scss'],
})
export class PortfolioInsightsComponent {
  /** The countries the person may see. */
  readonly countries = input.required<readonly CountryPortfolio[]>();
  readonly states = input.required<Partial<Record<WatchlistMarket, HoldingsState>>>();

  readonly view = input.required<InsightView>();

  private readonly factsStore = inject(HoldingFactsStore);
  private readonly chosen = signal<WatchlistMarket | null>(null);
  protected readonly markets = computed(() => this.countries().map(({ market }) => market));
  protected readonly country = computed(() => this.countries().find(({ market }) => market === this.chosen()) ?? this.countries()[0]);
  protected readonly market = computed(() => this.country().market);
  protected readonly rows = computed(() => this.states()[this.market()]?.rows ?? []);
  protected readonly holdings = computed(() => valuedHoldings(this.rows(), this.factsStore.of(this.market()).etfTypes()));
  protected readonly history = computed(() => this.country().summary?.history ?? []);
  protected readonly emptyText = computed(() => {
    const state = this.states()[this.market()];
    if (state?.failed) {
      return 'Your holdings could not be loaded.';
    }
    return !state || state.loading || state.pricing
      ? 'Loading…'
      : `Add ${this.market()} stocks or ETFs with a quantity in the ${this.market()} holdings tab to see these.`;
  });

  protected choose(market: WatchlistMarket): void {
    this.chosen.set(market);
  }
}
