import { NoAnalysisComponent } from '../../shared/components/landing/no-analysis.component';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { FetchAiButtonComponent } from '../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { latestAnalysis } from '../../core/ai/latest-analysis';
import { withoutProviderNames } from '../../core/ai/ai-failure-text';
import { AiFailureComponent } from '../../shared/components/ai-failure/ai-failure.component';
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
  AI_PROVIDER_NAMES,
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
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';

/**
 * One sector or industry: shows the saved Gemini or Groq analysis. Opening it never calls an AI provider; one is called
 * only when the person presses Fetch AI (each call
 * uses free quota). The parent creates one per picked sector.
 */
@Component({
  selector: 'app-sector-detail',
  standalone: true,
  imports: [
    NoAnalysisComponent,
    LandingCardComponent,
    FetchAiButtonComponent,
    MinimizeButtonComponent,
    AiFailureComponent,
    RawResponseComponent,
    AppDatePipe,
    SectorAnalysisViewComponent,
    SectorAudioComponent,
    SectorMenuComponent,
    AiProgressComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-detail.component.html',
})
export class SectorDetailComponent implements OnInit {
  readonly market = input.required<ResearchMarket>();
  readonly sector = input.required<ResearchSector>();
  /** The industry to report on, inside the sector; null for the sector itself. */
  readonly industry = input<ResearchIndustry | null>(null);
  /** The sector's saved industries: a report's industry cards with these names open their own report. */
  readonly industryNames = input<readonly string[]>([]);
  readonly industryRows = computed(() =>
    this.industry() ? [] : this.industryNames().map((name): LandingRow => ({ id: name, title: name })),
  );
  readonly openIndustry = output<string>();
  readonly back = output<void>();

  /** True when shown in the analysis dock, whose window has its own minimize and close buttons. */
  readonly inWindow = input(false);
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<SectorAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  /** The one analysis of this subject, whichever AI wrote it. */
  readonly shown = computed(() => latestAnalysis(this.state()?.analyses));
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

  private readonly windows = inject(AnalysisWindows);
  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<{ call: Observable<SectorAnalyses>; fallback: string }>();

  ngOnInit(): void {
    this.actions$
      .pipe(
        switchMap(({ call, fallback }) =>
          call.pipe(
            switchMap((state) => this.follow(state)),
            tap((state) => {
              this.requesting.set(false);
              this.show(state);
            }),
            catchError((error: unknown) => {
              this.requesting.set(false);
              this.error.set(withoutProviderNames(researchErrorMessage(error, fallback)));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
    this.load();
  }

  /** Shows the saved analyses; it never asks a provider for one. */
  load(): void {
    this.run(
      this.sectorResearchService.getAnalyses(this.sector().id, this.market(), this.industryId()),
      'The analysis could not be loaded.',
    );
  }

  /** Asks for a new analysis; the backend tries the AI services an admin switched on, in order, and replaces the saved one. */
  fetchAi(): void {
    this.request('AUTO');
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
    );
  }

  private industryId(): number | null {
    return this.industry()?.id ?? null;
  }

  private run(call: Observable<SectorAnalyses>, fallback: string): void {
    this.error.set('');
    this.actions$.next({ call, fallback });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: SectorAnalyses): Observable<SectorAnalyses> {
    return state.pending.length ? concat(of(state), this.sectorResearchService.watchPending(state)) : of(state);
  }

  private show(state: SectorAnalyses): void {
    this.state.set(state);
  }

  /** Puts the analysis aside; it keeps checking for the answer on whatever page the person goes to. */
  minimize(): void {
    this.windows.minimize({
      kind: 'sector',
      market: this.market(),
      sector: this.sector(),
      industry: this.industry(),
      id: `sector:${this.market()}:${this.sector().id}:${this.industryId() ?? ''}`,
      title: this.subject().name,
      about: `${this.industry() ? 'Industry' : 'Sector'} · AI analysis`,
    });
  }
}
