import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { SectorAnalysisContent, SectorOutlook, TickerCheck } from '../../core/sectors/sector-research.models';
import { SectorChartsComponent } from './sector-charts.component';
import { SectorCompetitionComponent } from './sector-competition.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { AnalysisTextComponent } from '../../shared/components/analysis-visuals/analysis-text.component';
import { FactTilesComponent } from '../../shared/components/analysis-visuals/fact-tiles.component';
import { PointCardsComponent } from '../../shared/components/analysis-visuals/point-cards.component';
import { VerdictDialsComponent } from '../../shared/components/analysis-visuals/verdict-dials.component';
import { Dial, dialOf } from '../../shared/components/analysis-visuals/verdict-scales';
import { StockTableComponent } from '../../shared/components/stock-table/stock-table.component';
import { SectorOutlookComponent } from './sector-outlook.component';
import { TickerBadgeComponent } from './ticker-badge.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';

const OUTLOOKS = { POSITIVE: '▲ Positive', NEUTRAL: '● Neutral', NEGATIVE: '▼ Negative' } as const;
import { WatchlistMarket } from '../../core/portfolio/wealth.models';

/** Draws one analysis. Every value is bound as text; sections without data are left out. Styles: src/styles. */
@Component({
  selector: 'app-sector-analysis-view',
  standalone: true,
  imports: [
    AnalysisTextComponent,
    FactTilesComponent,
    PointCardsComponent,
    VerdictDialsComponent,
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

  protected dials(verdict: NonNullable<SectorOutlook['verdict']>): Dial[] {
    return [
      dialOf('Sector attractiveness', 'quality', verdict.attractiveness),
      dialOf('Competitive intensity', 'burden', verdict.competitiveIntensity),
      dialOf('Long-term opportunity', 'quality', verdict.longTermOpportunity),
    ];
  }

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
