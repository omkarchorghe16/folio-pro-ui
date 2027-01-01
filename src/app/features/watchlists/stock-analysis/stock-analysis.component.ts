import { FetchAiButtonComponent } from '../../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { AnalysisDriversComponent } from '../../../shared/components/analysis-drivers/analysis-drivers.component';
import { AnalysisWindows } from '../../../core/ai/analysis-windows.service';
import { MinimizeButtonComponent } from '../../../shared/components/minimize-button/minimize-button.component';
import { latestAnalysis } from '../../../core/ai/latest-analysis';
import { withoutProviderNames } from '../../../core/ai/ai-failure-text';
import { AiFailureComponent } from '../../../shared/components/ai-failure/ai-failure.component';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal, ElementRef, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { AI_PROVIDER_NAMES, AiProviderChoice } from '../../../core/sectors/sector-research.models';
import { StockAnalyses, StockAnalysis, StockSubject } from '../../../core/watchlists/stock-analysis.models';
import { StockAnalysisService } from '../../../core/watchlists/stock-analysis.service';
import { researchErrorMessage } from '../../../core/sectors/sector-research.service';
import { AiProgressComponent } from '../../sectors/ai-progress.component';
import { toAnalysisAge } from '../../sectors/analysis-age';
import { DonutChartComponent } from '../../sectors/donut-chart.component';
import { returnBars, revenueShares, verdictGauges } from './stock-charts';
import { AddToWatchlistComponent } from '../../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { AnalysisSectionsComponent } from '../../../shared/components/analysis-sections/analysis-sections.component';
import { FundamentalsCardComponent } from '../../../shared/components/fundamentals-card/fundamentals-card.component';
import { ScaleBadgeComponent } from '../../../shared/components/scale-badge/scale-badge.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { CompareLinkComponent } from '../../compare/compare-link.component';
import { RawResponseComponent } from '../../../shared/components/raw-response/raw-response.component';
import { SectorAudioComponent } from '../../sectors/sector-audio.component';
import { OrderBookCardComponent } from './order-book-card.component';

interface Action {
  call: Observable<StockAnalyses>;
  fallback: string;
}

/**
 * The AI analysis of one watchlist stock, in the popup of the Company description column's AI button. A saved
 * analysis is read from the database and shown without calling a provider. When none is saved nothing is asked for: the
 * person presses Fetch AI (each call uses free quota), and the answer is saved for next time.
 * Fetch AI runs the prompt again on purpose.
 */
@Component({
  selector: 'app-stock-analysis',
  standalone: true,
  imports: [
    CompareLinkComponent,
    FetchAiButtonComponent,
    AnalysisDriversComponent,
    MinimizeButtonComponent,
    AiFailureComponent,
    OrderBookCardComponent,
    SectorAudioComponent,
    RawResponseComponent,
    StockLinkComponent,
    AddToWatchlistComponent,
    FundamentalsCardComponent,
    AnalysisSectionsComponent,
    ScaleBadgeComponent,
    AppDatePipe,
    AiProgressComponent,
    DonutChartComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-analysis.component.html',
  styleUrl: './stock-analysis.component.scss',
})
export class StockAnalysisComponent {
  readonly subject = input.required<StockSubject>();
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly returnBars = returnBars;
  readonly revenueShares = revenueShares;
  readonly verdictGauges = verdictGauges;
  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<StockAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed<StockAnalysis | undefined>(() => latestAnalysis(this.state()?.analyses));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly noProvider = computed(() => {
    const state = this.state();
    return !!state && !state.analyses.length && !!state.providers.length && state.providers.every((provider) => !provider.configured);
  });

  private readonly windows = inject(AnalysisWindows);
  private readonly service = inject(StockAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = toObservable(this.subject).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
      }),
      map((subject): Action => ({
        call: this.service.getAnalyses(subject),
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

  text(value: string): string {
    return value.replace(/_/g, ' ');
  }

  percent(value: number | null): string {
    return value === null ? '—' : `${value}%`;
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

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: StockAnalyses): Observable<StockAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.subject())) : of(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    const subject = this.subject();
    this.windows.minimize({
      kind: 'stock',
      subject,
      id: `stock:${subject.market}:${subject.symbol}`,
      title: subject.name || subject.symbol,
      about: `${subject.symbol} · AI analysis`,
    });
  }
}
