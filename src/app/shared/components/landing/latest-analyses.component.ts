import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AnalysisArea, LatestAnalysesService, LatestAnalysis } from '../../../core/ai/latest-analyses.service';
import { formatDate } from '../../../core/preferences/display-format';
import { ResearchMarket } from '../../../core/sectors/sector-research.models';
import { BadgeTone } from '../../ui/badge.component';
import { AnalysisTone } from '../../utils/analysis-tone';
import { dialOf } from '../analysis-visuals/verdict-scales';
import { LandingCardComponent, LandingRow } from './landing-card.component';

const SHOWN = 6;
/** More than are shown, because the page can leave some out. */
const ASKED = 20;
const BADGE_OF_TONE: Readonly<Record<AnalysisTone, BadgeTone>> = { good: 'positive', mid: 'warning', bad: 'negative' };

/** The newest saved AI analyses of a page with their verdict. Reads what is saved; no AI is called. */
@Component({
  selector: 'app-latest-analyses',
  standalone: true,
  imports: [LandingCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-landing-card
      heading="Latest AI analyses"
      [rows]="rows()"
      [loading]="latest.isLoading()"
      [error]="latest.error() ? 'The latest analyses could not be loaded.' : ''"
      emptyText="No analysis is saved yet. Open an item and press Fetch AI to write one."
      (opened)="open($event)"
    />
  `,
})
export class LatestAnalysesComponent {
  readonly area = input.required<AnalysisArea>();
  readonly market = input.required<ResearchMarket>();
  /** The title of the row, or null for an item the page no longer lists and so cannot open. */
  readonly titleOf = input.required<(analysis: LatestAnalysis) => string | null>();
  readonly opened = output<LatestAnalysis>();

  private readonly service = inject(LatestAnalysesService);
  protected readonly latest = rxResource({
    params: () => ({ area: this.area(), market: this.market() }),
    stream: ({ params }) => this.service.listLatest(params.area, params.market, ASKED),
  });
  private readonly analyses = computed(() => (this.latest.hasValue() ? this.latest.value() : []));
  protected readonly rows = computed(() =>
    this.analyses()
      .flatMap((analysis): LandingRow[] => {
        const title = this.titleOf()(analysis);
        return title === null ? [] : [{ id: idOf(analysis), title, ...details(analysis) }];
      })
      .slice(0, SHOWN),
  );

  protected open(id: string): void {
    const analysis = this.analyses().find((candidate) => idOf(candidate) === id);
    if (analysis) {
      this.opened.emit(analysis);
    }
  }
}

const idOf = (analysis: LatestAnalysis): string => `${analysis.kind}:${analysis.key}`;

function details({ attractiveness, riskLevel, generatedAt, summary }: LatestAnalysis): Partial<LandingRow> {
  const dials = [
    ...(attractiveness ? [dialOf('Attractiveness', 'quality', attractiveness)] : []),
    ...(riskLevel ? [dialOf('Risk', 'risk', riskLevel)] : []),
  ];
  return {
    value: formatDate(generatedAt, 'date'),
    badges: dials.map(({ label, text, tone }) => ({ text: `${label}: ${text}`, tone: tone ? BADGE_OF_TONE[tone] : 'neutral' })),
    note: summary,
  };
}
