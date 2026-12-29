import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { SectorAnalysisContent, TickerCheck } from '../../core/sectors/sector-research.models';
import { SectorChartsComponent } from './sector-charts.component';
import { SectorCompetitionComponent } from './sector-competition.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { StockTableComponent } from '../../shared/components/stock-table/stock-table.component';
import { SectorOutlookComponent } from './sector-outlook.component';
import { LEVEL_NAMES } from './sector-labels';
import { TickerBadgeComponent } from './ticker-badge.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';

const OUTLOOKS = { POSITIVE: '▲ Positive', NEUTRAL: '● Neutral', NEGATIVE: '▼ Negative' } as const;
import { WatchlistMarket } from '../../core/portfolio/wealth.models';

/** Draws one analysis. Every value is bound as text; sections without data are left out. Styles: src/styles. */
@Component({
  selector: 'app-sector-analysis-view',
  standalone: true,
  imports: [
    StockLinkComponent,
    AddToWatchlistComponent,
    StockTableComponent,
    AnalysisSectionsComponent,
    SectorChartsComponent,
    SectorCompetitionComponent,
    SectorOutlookComponent,
    TickerBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-analysis-view.component.html',
})
export class SectorAnalysisViewComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly content = input.required<SectorAnalysisContent>();
  readonly industryNames = input<readonly string[]>([]);
  readonly tickerChecks = input<readonly TickerCheck[]>([]);
  readonly openIndustry = output<string>();
  readonly outlooks = OUTLOOKS;
  readonly levelNames = LEVEL_NAMES;

  /** The saved industry of this name, which has its own report; null when there is none. */
  reportName(name: string): string | null {
    const wanted = name.trim().toLowerCase();
    return this.industryNames().find((saved) => saved.toLowerCase() === wanted) ?? null;
  }

  readonly pointLists = computed(() =>
    [
      { title: 'Growth drivers', tone: 'good', points: this.content().growthDrivers },
      { title: 'Risks', tone: 'bad', points: this.content().risks },
    ].filter((list) => list.points.length),
  );

  readonly quadrants = computed(() => {
    const swot = this.content().swot;
    return [
      { title: 'Strengths', texts: swot.strengths },
      { title: 'Weaknesses', texts: swot.weaknesses },
      { title: 'Opportunities', texts: swot.opportunities },
      { title: 'Threats', texts: swot.threats },
    ].filter((quadrant) => quadrant.texts.length);
  });
}
