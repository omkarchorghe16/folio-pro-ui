import { DecimalPipe } from '@angular/common';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorCompetition, TickerCheck } from '../../core/sectors/sector-research.models';
import { DonutChartComponent } from './donut-chart.component';
import { FORCE_NAMES, LEVEL_NAMES, POSITION_NAMES } from './sector-labels';
import { toCostSegments, toCountryBars } from './sector-charts';
import { TickerBadgeComponent } from './ticker-badge.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';

/** Global landscape, competition, profitability and costs. Styles: src/styles. */
@Component({
  selector: 'app-sector-competition',
  standalone: true,
  imports: [StockLinkComponent, AddToWatchlistComponent, DecimalPipe, DonutChartComponent, TickerBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-competition.component.html',
  // The cards join the parent's grid.
  styles: [':host { display:contents; }'],
})
export class SectorCompetitionComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly data = input.required<SectorCompetition>();
  readonly tickerChecks = input<readonly TickerCheck[]>([]);
  readonly forceNames = FORCE_NAMES;
  readonly levelNames = LEVEL_NAMES;
  readonly positionNames = POSITION_NAMES;
  readonly countryBars = computed(() => toCountryBars(this.data().countries));
  readonly costSegments = computed(() => toCostSegments(this.data().costStructure));
  readonly volatileCosts = computed(() => this.data().costStructure.filter((cost) => cost.volatility));
}
