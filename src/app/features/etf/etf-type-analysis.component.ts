import { NoAnalysisComponent } from '../../shared/components/landing/no-analysis.component';
import { FetchAiButtonComponent } from '../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { AnalysisDriversComponent } from '../../shared/components/analysis-drivers/analysis-drivers.component';
import { AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { latestAnalysis } from '../../core/ai/latest-analysis';
import { withoutProviderNames } from '../../core/ai/ai-failure-text';
import { AiFailureComponent } from '../../shared/components/ai-failure/ai-failure.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { EtfTypeAnalysisContent, EtfMarket, EtfShare, EtfTypeAnalyses, EtfTypeAnalysis } from '../../core/etf/etf.models';
import { AI_PROVIDER_NAMES, AiProviderChoice, SectorSegment } from '../../core/sectors/sector-research.models';
import { EtfTypeAnalysisService } from '../../core/etf/etf-type-analysis.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
import { DonutChartComponent } from '../sectors/donut-chart.component';
import { StockTableComponent } from '../../shared/components/stock-table/stock-table.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { SectorAudioComponent } from '../sectors/sector-audio.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';
import { AnalysisTextComponent } from '../../shared/components/analysis-visuals/analysis-text.component';
import { FactTilesComponent } from '../../shared/components/analysis-visuals/fact-tiles.component';
import { PointCardsComponent } from '../../shared/components/analysis-visuals/point-cards.component';
import { RiskLadderComponent } from '../../shared/components/analysis-visuals/risk-ladder.component';
import { VerdictDialsComponent } from '../../shared/components/analysis-visuals/verdict-dials.component';
import { ReturnBarsComponent, ReturnRow } from '../../shared/components/analysis-visuals/return-bars.component';
import { FigureBarsComponent, FigureRow } from '../../shared/components/analysis-visuals/figure-bars.component';
import { HoldingBarsComponent } from '../../shared/components/analysis-visuals/holding-bars.component';
import { numberOf } from '../../shared/components/analysis-visuals/figure-text';
import { Dial, dialOf, levelText } from '../../shared/components/analysis-visuals/verdict-scales';
import { Fact } from '../../shared/components/analysis-visuals/fact-tiles.component';

interface Action {
  call: Observable<EtfTypeAnalyses>;
  fallback: string;
}

/** Shares that have a figure, as the segments of a donut. */
export function toSegments(shares: readonly EtfShare[]): SectorSegment[] {
  return shares
    .filter((share): share is EtfShare & { sharePercent: number } => share.sharePercent !== null)
    .map((share) => ({ name: share.name, sharePercent: share.sharePercent }));
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one ETF type from Gemini or Groq. Saved analyses are shown at once; a provider is called only
 * when the user picks one without a saved analysis or chooses Fetch AI, because each call uses free quota.
 */
@Component({
  selector: 'app-etf-type-analysis',
  standalone: true,
  imports: [
    NoAnalysisComponent,
    AnalysisTextComponent,
    FactTilesComponent,
    PointCardsComponent,
    RiskLadderComponent,
    VerdictDialsComponent,
    ReturnBarsComponent,
    FigureBarsComponent,
    HoldingBarsComponent,
    FetchAiButtonComponent,
    AnalysisDriversComponent,
    MinimizeButtonComponent,
    AiFailureComponent,
    RawResponseComponent,
    AnalysisSectionsComponent,
    StockLinkComponent,
    AddToWatchlistComponent,
    StockTableComponent,
    AppDatePipe,
    DonutChartComponent,
    SectorAudioComponent,
    AiProgressComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './etf-type-analysis.component.html',
})
export class EtfTypeAnalysisComponent {
  readonly market = input.required<EtfMarket>();
  readonly name = input.required<string>();
  /** Tickers of the ETFs kept in the type; the prompt shows them. */
  readonly symbols = input<string[]>([]);
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<EtfTypeAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed<EtfTypeAnalysis | undefined>(() => latestAnalysis(this.state()?.analyses));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());

  private readonly windows = inject(AnalysisWindows);
  private readonly service = inject(EtfTypeAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = combineLatest([toObservable(this.market), toObservable(this.name)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
      }),
      map(([market, name]): Action => ({
        call: this.service.getAnalyses(market, name),
        fallback: 'The analysis could not be loaded.',
      })),
    );
    merge(opened$, this.actions$)
      .pipe(
        tap(() => this.error.set('')),
        switchMap(({ call, fallback }) =>
          call.pipe(
            switchMap((state) => this.follow(state)),
            tap((state) => {
              this.requesting.set(false);
              this.state.set(state);
            }),
            catchError((failure: unknown) => {
              this.requesting.set(false);
              this.error.set(withoutProviderNames(researchErrorMessage(failure, fallback)));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  segments = toSegments;
  text = label;

  protected readonly stages = ['EMERGING', 'GROWING', 'MATURE', 'DECLINING'] as const;
  protected readonly levelText = levelText;
  protected readonly dialOf = dialOf;

  protected dials(verdict: NonNullable<EtfTypeAnalysisContent['verdict']>): Dial[] {
    return [
      dialOf('Attractiveness', 'quality', verdict.attractiveness),
      dialOf('Risk', 'risk', verdict.riskLevel),
      dialOf('Diversification', 'spread', verdict.diversification),
      dialOf('Product quality', 'strength', verdict.productQuality),
      dialOf('Opportunity', 'quality', verdict.opportunity),
    ];
  }

  protected comparedReturns(returns: NonNullable<EtfTypeAnalysisContent['performance']>['returns']): ReturnRow[] {
    return returns.map((item) => ({ label: item.period, values: [item.categoryPercent, item.benchmarkPercent] }));
  }

  protected yearRows(years: EtfTypeAnalysisContent['calendarYears']): ReturnRow[] {
    return years.map(({ year, percent }) => ({ label: String(year), values: [percent] }));
  }

  protected costFacts(costs: NonNullable<EtfTypeAnalysisContent['costs']>): Fact[] {
    return [
      { label: 'Expense ratio', value: costs.expenseRatio },
      { label: 'Tracking', value: costs.tracking },
      { label: 'Liquidity', value: costs.liquidity },
    ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));
  }

  /** The yearly cost of each fund, the cheapest first; null when fewer than two are numbers. */
  protected feeRows(etfs: EtfTypeAnalysisContent['etfs']): FigureRow[] | null {
    const rows = etfs
      .map((etf) => ({ label: etf.symbol || etf.name || '—', text: etf.expenseRatio ?? '', value: numberOf(etf.expenseRatio) }))
      .filter((row) => row.value !== null)
      .sort((first, second) => first.value! - second.value!);
    return rows.length > 1 ? rows : null;
  }

  load(): void {
    this.actions$.next({
      call: this.service.getAnalyses(this.market(), this.name()),
      fallback: 'The analysis could not be loaded.',
    });
  }

  /** Asks for a new analysis; the backend tries the AI services an admin switched on, in order, and replaces the saved one. */
  fetchAi(): void {
    this.request('AUTO');
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.actions$.next({
      call: this.service.requestAnalysis(this.market(), this.name(), this.symbols(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: EtfTypeAnalyses): Observable<EtfTypeAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.market(), this.name())) : of(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    this.windows.minimize({
      kind: 'etf-type',
      market: this.market(),
      name: this.name(),
      symbols: this.symbols(),
      id: `etf-type:${this.market()}:${this.name()}`,
      title: this.name(),
      about: 'ETF type · AI analysis',
    });
  }
}
