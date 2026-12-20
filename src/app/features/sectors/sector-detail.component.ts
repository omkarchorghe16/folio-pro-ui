import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, of, switchMap, tap } from 'rxjs';
import {
  AI_PROVIDERS,
  AI_PROVIDER_NAMES,
  AiProvider,
  AiProviderChoice,
  ResearchIndustry,
  ResearchMarket,
  ResearchSector,
  SectorAnalyses,
  SectorAnalysis,
} from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { AiProgressComponent } from './ai-progress.component';
import { toAnalysisAge } from './analysis-age';
import { SectorAnalysisViewComponent } from './sector-analysis-view.component';
import { SectorAudioComponent } from './sector-audio.component';
import { SectorMenuComponent } from './sector-menu.component';
import { printAs, toPdfFileName } from './sector-pdf';
import { listSections } from './sector-sections';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { PreferencesService } from '../../core/preferences/preferences.service';

/**
 * One sector: shows the saved Gemini or Groq analysis. An AI provider is called only when the sector has no saved
 * analysis, when a provider without one is picked, or with Fetch new. The parent creates one per picked sector.
 */
@Component({
  selector: 'app-sector-detail',
  standalone: true,
  imports: [AppDatePipe, SectorAnalysisViewComponent, SectorAudioComponent, SectorMenuComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-detail.component.html',
})
export class SectorDetailComponent implements OnInit {
  private readonly preferences = inject(PreferencesService);
  readonly market = input.required<ResearchMarket>();
  readonly sector = input.required<ResearchSector>();
  /** The industry to report on, inside the sector; null for the sector itself. */
  readonly industry = input<ResearchIndustry | null>(null);
  /** The sector's saved industries: a report's industry cards with these names open their own report. */
  readonly industryNames = input<readonly string[]>([]);
  readonly openIndustry = output<string>();
  readonly back = output<void>();

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<SectorAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click (or the first automatic request) until the backend has answered it. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else the provider chosen in Settings (Gemini unless changed). */
  readonly shownProvider = computed<AiProvider>(
    () => this.picked() ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? this.preferences.preferences().aiProvider,
  );
  readonly shown = computed(() => this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly subject = computed(() => this.industry() ?? this.sector());
  readonly extraSections = computed(() => (this.industry() ? 'competition and stock table' : 'competition, outlook and stock table'));
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly sections = computed(() => {
    const analysis = this.shown();
    return analysis ? listSections(analysis.content) : [];
  });
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<{ call: Observable<SectorAnalyses>; fallback: string; autoFetch: boolean }>();

  ngOnInit(): void {
    this.actions$
      .pipe(
        switchMap(({ call, fallback, autoFetch }) =>
          call.pipe(
            switchMap((state) => this.follow(state, autoFetch)),
            tap((state) => {
              this.requesting.set(false);
              this.show(state);
            }),
            catchError((error: unknown) => {
              this.requesting.set(false);
              this.error.set(researchErrorMessage(error, fallback));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
    this.load();
  }

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  /** Shows the saved analyses, asking for a first one when there is none. */
  load(): void {
    this.run(
      this.sectorResearchService.getAnalyses(this.sector().id, this.market(), this.industryId()),
      'The analysis could not be loaded.',
      true,
    );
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

  downloadPdf(analysis: SectorAnalysis): void {
    const name = this.industry() ? `${this.sector().name} ${this.subject().name}` : this.subject().name;
    printAs(
      toPdfFileName(
        name,
        this.market() === 'INDIA' ? 'India' : 'US',
        this.names[analysis.provider],
        analysis.generatedAt ?? new Date().toISOString(),
      ),
    );
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.run(
      this.sectorResearchService.requestAnalysis(this.sector().id, this.market(), choice, this.industryId()),
      'A new analysis could not be requested.',
      false,
    );
  }

  private industryId(): number | null {
    return this.industry()?.id ?? null;
  }

  private run(call: Observable<SectorAnalyses>, fallback: string, autoFetch: boolean): void {
    this.error.set('');
    this.actions$.next({ call, fallback, autoFetch });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: SectorAnalyses, autoFetch: boolean): Observable<SectorAnalyses> {
    const hasNothing = !state.analyses.length && !state.pending.length && !state.failures.length;
    if (autoFetch && hasNothing) {
      this.show(state);
      this.requesting.set(true);
      return this.sectorResearchService
        .requestAnalysis(state.sectorId, state.market, this.preferences.analysisChoice(), this.industryId())
        .pipe(switchMap((requested) => this.follow(requested, false)));
    }
    return state.pending.length ? concat(of(state), this.sectorResearchService.watchPending(state)) : of(state);
  }

  private show(state: SectorAnalyses): void {
    this.state.set(state);
  }
}
