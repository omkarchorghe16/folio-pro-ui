import { AiProvidersService } from '../../core/ai/ai-providers.service';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { AiProviderNameComponent } from '../../shared/ui/ai-provider-name.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { IpoAnalyses, IpoAnalysis, IpoListing } from '../../core/ipo/ipo.models';
import { AI_PROVIDER_NAMES, AiProvider, AiProviderChoice } from '../../core/sectors/sector-research.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { SectorAudioComponent } from '../sectors/sector-audio.component';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';

interface Action {
  call: Observable<IpoAnalyses>;
  fallback: string;
}

/**
 * The AI analysis of one IPO from Gemini or Groq. Saved analyses are shown at once; a provider is called only when
 * the user picks one without a saved analysis or chooses Fetch new, because each call uses free quota.
 */
@Component({
  selector: 'app-ipo-analysis',
  standalone: true,
  imports: [
    RawResponseComponent,
    AnalysisSectionsComponent,
    AiProviderNameComponent,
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
  private readonly preferences = inject(PreferencesService);
  readonly listing = input.required<IpoListing>();
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = inject(AiProvidersService).providers;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<IpoAnalyses | null>(null);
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
  readonly shown = computed<IpoAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()),
  );
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly ipoService = inject(IpoService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = toObservable(this.listing).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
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
              this.error.set(researchErrorMessage(failure, fallback));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  load(): void {
    this.actions$.next({ call: this.ipoService.getAnalyses(this.listing()), fallback: 'The analysis could not be loaded.' });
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
      call: this.ipoService.requestAnalysis(this.listing(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: IpoAnalyses): Observable<IpoAnalyses> {
    return state.pending.length ? concat(of(state), this.ipoService.watchPending(state)) : of(state);
  }
}
