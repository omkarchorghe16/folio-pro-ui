import { AiProvidersService } from '../../core/ai/ai-providers.service';
import { AiProviderNameComponent } from '../../shared/ui/ai-provider-name.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { EtfAnalyses, EtfAnalysis, EtfMarket, EtfSubject } from '../../core/etf/etf.models';
import { AI_PROVIDER_NAMES, AiProvider, AiProviderChoice } from '../../core/sectors/sector-research.models';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { StockTableComponent } from '../../shared/components/stock-table/stock-table.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';
import { SectorAudioComponent } from '../sectors/sector-audio.component';
import { EtfResearchLinksComponent } from './etf-research-links.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { FundamentalsCardComponent } from '../../shared/components/fundamentals-card/fundamentals-card.component';
import { ScaleBadgeComponent } from '../../shared/components/scale-badge/scale-badge.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';

interface Action {
  call: Observable<EtfAnalyses>;
  fallback: string;
}

/**
 * The AI analysis of one ETF from Gemini or Groq, built like EtfTypeAnalysisComponent. Saved analyses are shown at
 * once; a provider is called only when the user picks one without a saved analysis or chooses Fetch new, because each
 * call uses free quota.
 */
@Component({
  selector: 'app-etf-analysis',
  standalone: true,
  imports: [
    RawResponseComponent,
    AiProviderNameComponent,
    StockLinkComponent,
    AddToWatchlistComponent,
    FundamentalsCardComponent,
    AnalysisSectionsComponent,
    ScaleBadgeComponent,
    StockTableComponent,
    AppDatePipe,
    SectorAudioComponent,
    AiProgressComponent,
    EtfResearchLinksComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './etf-analysis.component.html',
})
export class EtfAnalysisComponent {
  private readonly preferences = inject(PreferencesService);
  readonly market = input.required<EtfMarket>();
  readonly symbol = input.required<string>();
  readonly name = input<string | null>(null);
  /** Names of the user's ETF types the ETF is in; the prompt shows them. */
  readonly types = input<string[]>([]);
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = inject(AiProvidersService).providers;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<EtfAnalyses | null>(null);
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
  readonly shown = computed<EtfAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()),
  );
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly service = inject(EtfAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    // Name and types are not watched: renaming or regrouping the ETF must not reload (and so hide) the analysis.
    const opened$ = combineLatest([toObservable(this.market), toObservable(this.symbol)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
      }),
      map((): Action => ({
        call: this.service.getAnalyses(this.subject()),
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

  private subject(): EtfSubject {
    return { market: this.market(), symbol: this.symbol(), name: this.name(), types: this.types() };
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: EtfAnalyses): Observable<EtfAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.subject())) : of(state);
  }
}
