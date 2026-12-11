import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, output, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, of, switchMap, tap } from 'rxjs';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice, ResearchIndustry, ResearchMarket, ResearchSector,
  SectorAnalyses,
  SectorAnalysis,
} from '../../core/models/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/services/sector-research.service';
import { AiProgressComponent } from './ai-progress.component';
import { toAnalysisAge } from './analysis-age';
import { SectorAnalysisViewComponent } from './sector-analysis-view.component';
import { SectorAudioComponent } from './sector-audio.component';
import { SectorMenuComponent } from './sector-menu.component';
import { printAs, toPdfFileName } from './sector-pdf';
import { listSections } from './sector-sections';

/**
 * One sector: shows the saved Gemini or Groq analysis. An AI provider is called only when the sector has no saved
 * analysis, when a provider without one is picked, or with Fetch new. The parent creates one per picked sector.
 */
@Component({
  selector: 'app-sector-detail',
  standalone: true,
  imports: [DatePipe, SectorAnalysisViewComponent, SectorAudioComponent, SectorMenuComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="print-only">Folio Pro {{ industry() ? sector().name + ' industry' : 'sector' }} report ·
      {{ market() === 'INDIA' ? 'India' : 'US' }} market</p>
    @if (industry()) {
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <button type="button" class="research-button" (click)="back.emit()">← Back</button>
        <span>{{ sector().name }} › <strong aria-current="page">{{ subject().name }}</strong></span>
      </nav>
    }
    <header class="detail-header">
      <div>
        <div class="title-line">
          <h2>{{ subject().name }}</h2>
          @if (age(); as age) {
            <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }} · {{ age.advice }}</span>
          }
        </div>
        <p>{{ subject().description }}</p>
        @if (shown(); as analysis) {
          <p class="updated">Last updated {{ analysis.generatedAt | date:'medium' }} by {{ names[analysis.provider] }}</p>
        }
      </div>
      <div class="detail-actions">
        @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
          <app-sector-audio [market]="market()" [sectorName]="subject().name" [report]="reportElement()?.nativeElement" />
        }
        <div role="group" aria-label="AI provider of the analysis">
          @for (provider of providers; track provider) {
            <button type="button" class="research-button" [attr.aria-pressed]="provider === shownProvider()"
              [disabled]="!state() || busy()" (click)="pick(provider)">{{ names[provider] }} analysis{{ isSaved(provider) ? ' ✓' : '' }}</button>
          }
        </div>
        @if (shown(); as analysis) {
          <button type="button" class="research-button" title="Choose Save as PDF in the print dialog"
            (click)="downloadPdf(analysis)">⬇ Download PDF</button>
        }
        <button type="button" class="research-button primary" [disabled]="!state() || busy()" (click)="fetchNew()">
          ↻ Fetch new</button>
      </div>
    </header>
    @if (!state() && !error()) { <app-ai-progress title="Loading the saved analysis…" /> }
    @if (requesting() && !isWriting()) {
      <app-ai-progress [title]="'Asking ' + names[shownProvider()] + ' to write the analysis…'"
        hint="The request is being sent. Please keep this page open." />
    }
    @if (isWriting()) {
      <app-ai-progress [title]="writingNames() + ' is writing the analysis…'"
        hint="Gemini writes a long report in three steps, which can take several minutes. It appears here by itself when it is ready." />
    }
    @for (failure of state()?.failures ?? []; track failure.provider) {
      <p class="research-error" role="alert">{{ failure.message }}.</p>
    }
    @if (error()) {
      <p class="research-error" role="alert">{{ error() }}
        <button type="button" class="research-button" (click)="load()">Check again</button></p>
    }
    @if (shown(); as analysis) {
      <p class="research-note">Model: {{ analysis.model }}. AI-generated from the model's training data, not live market data:
        figures can be outdated or wrong. Not investment advice.</p>
      @if (!analysis.content.competition || (!industry() && !analysis.content.outlook)) {
        <p class="research-note">{{ analysis.provider === 'GROQ'
          ? 'Groq analyses cover the main sections only; Gemini adds ' + extraSections() + '.'
          : 'This analysis lacks the ' + extraSections() + ' sections. Fetch new to ask for them.' }}</p>
      }
      <app-sector-menu class="section-menu" [sections]="sections()" />
      <div #report class="analysis-grid">
        <app-sector-analysis-view [content]="analysis.content" [industryNames]="industryNames()"
          [tickerChecks]="analysis.tickerChecks ?? []"
          (openIndustry)="openIndustry.emit($event)" />
      </div>
    } @else if (state() && !isWriting()) {
      <p class="research-note">No {{ names[shownProvider()] }} analysis is saved. Choose
        {{ names[shownProvider()] }} analysis or Fetch new to ask for one.</p>
    }
  `,
})
export class SectorDetailComponent implements OnInit {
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

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed(() => this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly subject = computed(() => this.industry() ?? this.sector());
  readonly extraSections = computed(() => (this.industry() ? 'competition' : 'competition and outlook'));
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
    this.actions$.pipe(
      switchMap(({ call, fallback, autoFetch }) => call.pipe(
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
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
    this.load();
  }

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  /** Shows the saved analyses, asking for a first one when there is none. */
  load(): void {
    this.run(this.sectorResearchService.getAnalyses(this.sector().id, this.market(), this.industryId()),
      'The analysis could not be loaded.', true);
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
    printAs(toPdfFileName(name, this.market() === 'INDIA' ? 'India' : 'US',
      this.names[analysis.provider], analysis.generatedAt));
  }

  private request(choice: AiProviderChoice): void {
    this.requesting.set(true);
    this.run(this.sectorResearchService.requestAnalysis(this.sector().id, this.market(), choice, this.industryId()),
      'A new analysis could not be requested.', false);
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
      return this.sectorResearchService.requestAnalysis(state.sectorId, state.market, 'AUTO', this.industryId())
        .pipe(switchMap((requested) => this.follow(requested, false)));
    }
    return state.pending.length ? concat(of(state), this.sectorResearchService.watchPending(state)) : of(state);
  }

  private show(state: SectorAnalyses): void {
    this.state.set(state);
  }
}
