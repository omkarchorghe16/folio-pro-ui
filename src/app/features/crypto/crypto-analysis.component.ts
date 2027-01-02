import { NoAnalysisComponent } from '../../shared/components/landing/no-analysis.component';
import { FetchAiButtonComponent } from '../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { CompareLinkComponent } from '../compare/compare-link.component';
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
import { CryptoAnalysisContent, CryptoAnalyses, CryptoAnalysis, CryptoSubject, CryptoSubjectKind } from '../../core/crypto/crypto.models';
import { AI_PROVIDER_NAMES, AiProviderChoice } from '../../core/sectors/sector-research.models';
import { CryptoAnalysisService } from '../../core/crypto/crypto-analysis.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';
import { SectorAudioComponent } from '../sectors/sector-audio.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';
import { AnalysisTextComponent } from '../../shared/components/analysis-visuals/analysis-text.component';
import { FactTilesComponent } from '../../shared/components/analysis-visuals/fact-tiles.component';
import { PointCardsComponent } from '../../shared/components/analysis-visuals/point-cards.component';
import { RiskLadderComponent } from '../../shared/components/analysis-visuals/risk-ladder.component';
import { VerdictDialsComponent } from '../../shared/components/analysis-visuals/verdict-dials.component';
import { ReturnBarsComponent, ReturnRow } from '../../shared/components/analysis-visuals/return-bars.component';
import { Dial, dialOf } from '../../shared/components/analysis-visuals/verdict-scales';

interface Action {
  call: Observable<CryptoAnalyses>;
  fallback: string;
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one coin or one group of coins from Gemini or Groq. Saved analyses are shown at once; a provider
 * is called only when the user picks one without a saved analysis or chooses Fetch AI, because each call uses free quota.
 */
@Component({
  selector: 'app-crypto-analysis',
  standalone: true,
  imports: [
    NoAnalysisComponent,
    AnalysisTextComponent,
    FactTilesComponent,
    PointCardsComponent,
    RiskLadderComponent,
    VerdictDialsComponent,
    ReturnBarsComponent,
    FetchAiButtonComponent,
    CompareLinkComponent,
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
  templateUrl: './crypto-analysis.component.html',
})
export class CryptoAnalysisComponent {
  readonly kind = input.required<CryptoSubjectKind>();
  readonly name = input.required<string>();
  /** The coin's ticker; empty for a group. */
  readonly symbol = input<string | null>(null);
  /** Tickers of the coins kept in a group; the prompt shows them. */
  readonly symbols = input<string[]>([]);
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<CryptoAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed<CryptoAnalysis | undefined>(() => latestAnalysis(this.state()?.analyses));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());

  private readonly windows = inject(AnalysisWindows);
  private readonly service = inject(CryptoAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    // The symbols are not watched: a coin added to the group must not reload (and so hide) the analysis.
    const opened$ = combineLatest([toObservable(this.kind), toObservable(this.name), toObservable(this.symbol)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
      }),
      map((): Action => ({ call: this.service.getAnalyses(this.subject()), fallback: 'The analysis could not be loaded.' })),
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

  protected dials(verdict: NonNullable<CryptoAnalysisContent['verdict']>): Dial[] {
    return [
      dialOf('Attractiveness', 'quality', verdict.attractiveness),
      dialOf('Risk', 'risk', verdict.riskLevel),
      dialOf('Maturity', 'maturity', verdict.maturity),
      dialOf('Opportunity', 'quality', verdict.opportunity),
    ];
  }

  protected returnRows(returns: readonly { period: string; percent: number | null }[]): ReturnRow[] {
    return returns.map(({ period, percent }) => ({ label: period, values: [percent] }));
  }

  load(): void {
    this.actions$.next({ call: this.service.getAnalyses(this.subject()), fallback: 'The analysis could not be loaded.' });
  }

  /** Asks for a new analysis; the backend tries the AI services an admin switched on, in order, and replaces the saved one. */
  fetchAi(): void {
    this.request('AUTO');
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.actions$.next({
      call: this.service.requestAnalysis(this.subject(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  private subject(): CryptoSubject {
    return { kind: this.kind(), name: this.name(), symbol: this.symbol(), symbols: this.symbols() };
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: CryptoAnalyses): Observable<CryptoAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.subject())) : of(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    const subject = this.subject();
    this.windows.minimize({
      kind: 'crypto',
      subject,
      id: `crypto:${subject.kind}:${subject.symbol ?? subject.name}`,
      title: subject.name,
      about: 'Crypto · AI analysis',
    });
  }
}
