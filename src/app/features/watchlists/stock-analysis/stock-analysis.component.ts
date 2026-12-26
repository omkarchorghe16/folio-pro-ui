import { AiProvidersService } from '../../../core/ai/ai-providers.service';
import { AiProviderNameComponent } from '../../../shared/ui/ai-provider-name.component';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal, ElementRef, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { AI_PROVIDER_NAMES, AiProvider, AiProviderChoice } from '../../../core/sectors/sector-research.models';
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
import { PreferencesService } from '../../../core/preferences/preferences.service';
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
 * person presses Analyse with Gemini or Groq (each call uses free quota), and the answer is saved for next time.
 * Fetch new runs the prompt again on purpose.
 */
@Component({
  selector: 'app-stock-analysis',
  standalone: true,
  imports: [
    OrderBookCardComponent,
    SectorAudioComponent,
    RawResponseComponent,
    AiProviderNameComponent,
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
  private readonly preferences = inject(PreferencesService);
  readonly subject = input.required<StockSubject>();
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly returnBars = returnBars;
  readonly revenueShares = revenueShares;
  readonly verdictGauges = verdictGauges;
  readonly providers = inject(AiProvidersService).providers;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<StockAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else the provider chosen in Settings (Gemini unless changed). */
  readonly shownProvider = computed<AiProvider>(
    () =>
      this.picked() ??
      this.state()?.analyses.find((analysis) => this.providers().includes(analysis.provider))?.provider ??
      this.state()?.pending[0] ??
      this.preferences.defaultProvider(),
  );
  readonly shown = computed<StockAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()),
  );
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));
  readonly noProvider = computed(() => {
    const state = this.state();
    return !!state && !state.analyses.length && !!state.providers.length && state.providers.every((provider) => !provider.configured);
  });

  private readonly service = inject(StockAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = toObservable(this.subject).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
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
              this.error.set(researchErrorMessage(failure, fallback));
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

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  load(): void {
    this.actions$.next({ call: this.service.getAnalyses(this.subject()), fallback: 'The analysis could not be loaded.' });
  }

  pick(provider: AiProvider): void {
    this.picked.set(provider);
    if (!this.isSaved(provider) && !this.busy()) {
      this.request(provider);
    }
  }

  fetchNew(): void {
    this.picked.set(this.shownProvider());
    this.request(this.shownProvider());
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
}
