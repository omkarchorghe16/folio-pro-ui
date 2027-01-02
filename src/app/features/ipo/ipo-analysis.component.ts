import { NoAnalysisComponent } from '../../shared/components/landing/no-analysis.component';
import { FetchAiButtonComponent } from '../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { latestAnalysis } from '../../core/ai/latest-analysis';
import { withoutProviderNames } from '../../core/ai/ai-failure-text';
import { AiFailureComponent } from '../../shared/components/ai-failure/ai-failure.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { IpoAnalysisContent, IpoAnalyses, IpoAnalysis, IpoListing } from '../../core/ipo/ipo.models';
import { AI_PROVIDER_NAMES, AiProviderChoice } from '../../core/sectors/sector-research.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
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
import { Dial, dialOf } from '../../shared/components/analysis-visuals/verdict-scales';
import { DonutChartComponent } from '../sectors/donut-chart.component';
import { SectorSegment } from '../../core/sectors/sector-research.models';

interface Action {
  call: Observable<IpoAnalyses>;
  fallback: string;
}

/**
 * The AI analysis of one IPO from Gemini or Groq. Saved analyses are shown at once; a provider is called only when
 * the user picks one without a saved analysis or chooses Fetch AI, because each call uses free quota.
 */
@Component({
  selector: 'app-ipo-analysis',
  standalone: true,
  imports: [
    NoAnalysisComponent,
    AnalysisTextComponent,
    FactTilesComponent,
    PointCardsComponent,
    RiskLadderComponent,
    VerdictDialsComponent,
    DonutChartComponent,
    FetchAiButtonComponent,
    MinimizeButtonComponent,
    AiFailureComponent,
    RawResponseComponent,
    AnalysisSectionsComponent,
    StockLinkComponent,
    AddToWatchlistComponent,
    AppDatePipe,
    SectorAudioComponent,
    AiProgressComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ipo-analysis.component.html',
})
export class IpoAnalysisComponent {
  readonly listing = input.required<IpoListing>();
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<IpoAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed<IpoAnalysis | undefined>(() => latestAnalysis(this.state()?.analyses));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());

  private readonly windows = inject(AnalysisWindows);
  private readonly ipoService = inject(IpoService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = toObservable(this.listing).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
      }),
      map((ipo): Action => ({ call: this.ipoService.getAnalyses(ipo), fallback: 'The analysis could not be loaded.' })),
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

  protected dials(verdict: NonNullable<IpoAnalysisContent['verdict']>, valuation: IpoAnalysisContent['valuation']): Dial[] {
    const risk = dialOf('Risk', 'risk', verdict.riskLevel);
    return valuation ? [risk, dialOf('Valuation', 'offer', valuation.assessment)] : [risk];
  }

  /** The shares of the money raised; null when fewer than two purposes have one. */
  protected proceeds(purposes: IpoAnalysisContent['useOfProceeds']): SectorSegment[] | null {
    const shares = purposes.filter(({ sharePercent }) => sharePercent !== null);
    return shares.length > 1 ? shares.map(({ purpose, sharePercent }) => ({ name: purpose, sharePercent })) : null;
  }

  load(): void {
    this.actions$.next({ call: this.ipoService.getAnalyses(this.listing()), fallback: 'The analysis could not be loaded.' });
  }

  /** Asks for a new analysis; the backend tries the AI services an admin switched on, in order, and replaces the saved one. */
  fetchAi(): void {
    this.request('AUTO');
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.actions$.next({
      call: this.ipoService.requestAnalysis(this.listing(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: IpoAnalyses): Observable<IpoAnalyses> {
    return state.pending.length ? concat(of(state), this.ipoService.watchPending(state)) : of(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    const listing = this.listing();
    this.windows.minimize({
      kind: 'ipo',
      listing,
      id: `ipo:${listing.market}:${listing.id}`,
      title: listing.name,
      about: 'IPO · AI analysis',
    });
  }
}
