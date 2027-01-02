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
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { MfAnalysisContent, MfAnalyses, MfAnalysis, MfSubjectKind } from '../../core/mutual-funds/mutual-fund.models';
import { AI_PROVIDER_NAMES, AiProviderChoice } from '../../core/sectors/sector-research.models';
import { MutualFundAnalysisService } from '../../core/mutual-funds/mutual-fund-analysis.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';
import { SectorAudioComponent } from '../sectors/sector-audio.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { CompareLinkComponent } from '../compare/compare-link.component';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';
import { AnalysisTextComponent } from '../../shared/components/analysis-visuals/analysis-text.component';
import { FactTilesComponent } from '../../shared/components/analysis-visuals/fact-tiles.component';
import { PointCardsComponent } from '../../shared/components/analysis-visuals/point-cards.component';
import { RiskLadderComponent } from '../../shared/components/analysis-visuals/risk-ladder.component';
import { VerdictDialsComponent } from '../../shared/components/analysis-visuals/verdict-dials.component';
import { Dial, dialOf } from '../../shared/components/analysis-visuals/verdict-scales';

interface Action {
  call: Observable<MfAnalyses>;
  fallback: string;
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one mutual fund category or one fund from Gemini or Groq, written with the catalog's own figures. Saved analyses are shown at once; a provider
 * is called only when the user picks one without a saved analysis or chooses Fetch AI, because each call uses free quota.
 */
@Component({
  selector: 'app-mf-analysis',
  standalone: true,
  imports: [
    NoAnalysisComponent,
    AnalysisTextComponent,
    FactTilesComponent,
    PointCardsComponent,
    RiskLadderComponent,
    VerdictDialsComponent,
    CompareLinkComponent,
    FetchAiButtonComponent,
    AnalysisDriversComponent,
    MinimizeButtonComponent,
    AiFailureComponent,
    RawResponseComponent,
    AnalysisSectionsComponent,
    AppDatePipe,
    SectorAudioComponent,
    AiProgressComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-analysis.component.html',
})
export class MfAnalysisComponent {
  readonly kind = input.required<MfSubjectKind>();
  /** The category key or the fund's scheme code. */
  readonly key = input.required<string>();
  readonly name = input.required<string>();
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<MfAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed<MfAnalysis | undefined>(() => latestAnalysis(this.state()?.analyses));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());

  private readonly windows = inject(AnalysisWindows);
  private readonly service = inject(MutualFundAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = combineLatest([toObservable(this.kind), toObservable(this.key)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
      }),
      map((): Action => ({ call: this.service.getAnalyses(this.kind(), this.key()), fallback: 'The analysis could not be loaded.' })),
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

  text = label;

  protected dials(verdict: NonNullable<MfAnalysisContent['verdict']>): Dial[] {
    return [
      dialOf('Attractiveness', 'quality', verdict.attractiveness),
      dialOf('Risk', 'risk', verdict.riskLevel),
      dialOf('Cost', 'burden', verdict.cost),
      dialOf('Opportunity', 'quality', verdict.opportunity),
    ];
  }

  load(): void {
    this.actions$.next({ call: this.service.getAnalyses(this.kind(), this.key()), fallback: 'The analysis could not be loaded.' });
  }

  /** Asks for a new analysis; the backend tries the AI services an admin switched on, in order, and replaces the saved one. */
  fetchAi(): void {
    this.request('AUTO');
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.actions$.next({
      call: this.service.requestAnalysis(this.kind(), this.key(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: MfAnalyses): Observable<MfAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.kind(), this.key())) : of(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    this.windows.minimize({
      kind: 'mutual-fund',
      subjectKind: this.kind(),
      key: this.key(),
      name: this.name(),
      id: `mutual-fund:${this.kind()}:${this.key()}`,
      title: this.name(),
      about: 'Mutual funds · AI analysis',
    });
  }
}
