import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, of, switchMap, tap } from 'rxjs';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice, ResearchMarket, ResearchSector, SectorAnalyses,
} from '../../core/models/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/services/sector-research.service';
import { SectorAnalysisViewComponent } from './sector-analysis-view.component';
import { SectorAudioComponent } from './sector-audio.component';

/**
 * One sector: shows the saved Gemini or Groq analysis. An AI provider is called only when the sector has no saved
 * analysis, when a provider without one is picked, or with Fetch new. The parent creates one per picked sector.
 */
@Component({
  selector: 'app-sector-detail',
  standalone: true,
  imports: [DatePipe, SectorAnalysisViewComponent, SectorAudioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="detail-header">
      <div>
        <h2>{{ sector().name }}</h2>
        <p>{{ sector().description }}</p>
      </div>
      <div class="detail-actions">
        @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
          <app-sector-audio [market]="market()" [sectorName]="sector().name" [content]="analysis.content" />
        }
        <div role="group" aria-label="AI provider of the analysis">
          @for (provider of providers; track provider) {
            <button type="button" class="research-button" [attr.aria-pressed]="provider === shownProvider()"
              [disabled]="!state()" (click)="pick(provider)">{{ names[provider] }} analysis{{ isSaved(provider) ? ' ✓' : '' }}</button>
          }
        </div>
        <button type="button" class="research-button primary" [disabled]="!state() || isWriting()" (click)="fetchNew()">
          ↻ Fetch new</button>
      </div>
    </header>
    <div role="status">
      @if (!state() && !error()) { <p class="research-note">Loading the saved analysis…</p> }
      @if (isWriting()) {
        <p class="research-note">{{ writingNames() }} is writing the analysis. Gemini writes a long report in three steps, which can take several minutes.</p>
      }
    </div>
    @for (failure of state()?.failures ?? []; track failure.provider) {
      <p class="research-error" role="alert">{{ failure.message }}.</p>
    }
    @if (error()) {
      <p class="research-error" role="alert">{{ error() }}
        <button type="button" class="research-button" (click)="load()">Check again</button></p>
    }
    @if (shown(); as analysis) {
      <p class="research-note">By {{ names[analysis.provider] }} ({{ analysis.model }}) on
        {{ analysis.generatedAt | date:'medium' }}. AI-generated from the model's training data, not live market data:
        figures can be outdated or wrong. Not investment advice.</p>
      @if (!analysis.content.competition || !analysis.content.outlook) {
        <p class="research-note">{{ analysis.provider === 'GROQ'
          ? 'Groq analyses cover the main sections only; Gemini adds competition and outlook.'
          : 'This analysis lacks the competition or outlook sections. Fetch new to ask for them.' }}</p>
      }
      <div class="analysis-grid"><app-sector-analysis-view [content]="analysis.content" /></div>
    } @else if (state() && !isWriting()) {
      <p class="research-note">No {{ names[shownProvider()] }} analysis is saved. Choose
        {{ names[shownProvider()] }} analysis or Fetch new to ask for one.</p>
    }
  `,
})
export class SectorDetailComponent implements OnInit {
  readonly market = input.required<ResearchMarket>();
  readonly sector = input.required<ResearchSector>();
  /** The providers with a saved analysis, whenever that is known. */
  readonly savedChange = output<AiProvider[]>();

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<SectorAnalyses | null>(null);
  readonly error = signal('');
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed(() => this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<{ call: Observable<SectorAnalyses>; fallback: string; autoFetch: boolean }>();

  ngOnInit(): void {
    this.actions$.pipe(
      switchMap(({ call, fallback, autoFetch }) => call.pipe(
        switchMap((state) => this.follow(state, autoFetch)),
        tap((state) => this.show(state)),
        catchError((error: unknown) => {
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
    this.run(this.sectorResearchService.getAnalyses(this.sector().id, this.market()),
      'The analysis could not be loaded.', true);
  }

  pick(provider: AiProvider): void {
    this.picked.set(provider);
    if (!this.isSaved(provider) && !this.isWriting()) {
      this.request(provider);
    }
  }

  fetchNew(): void {
    this.picked.set(this.shownProvider());
    this.request(this.shownProvider());
  }

  private request(choice: AiProviderChoice): void {
    this.run(this.sectorResearchService.requestAnalysis(this.sector().id, this.market(), choice),
      'A new analysis could not be requested.', false);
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
      return this.sectorResearchService.requestAnalysis(state.sectorId, state.market, 'AUTO')
        .pipe(switchMap((requested) => this.follow(requested, false)));
    }
    return state.pending.length ? concat(of(state), this.sectorResearchService.watchPending(state)) : of(state);
  }

  private show(state: SectorAnalyses): void {
    this.state.set(state);
    this.savedChange.emit(state.analyses.map((analysis) => analysis.provider));
  }
}
