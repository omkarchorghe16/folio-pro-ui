import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { IpoAnalyses, IpoAnalysis, IpoListing } from '../../core/models/ipo.models';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice,
} from '../../core/models/sector-research.models';
import { IpoService } from '../../core/services/ipo.service';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { SectorAudioComponent } from '../sectors/sector-audio.component';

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
  imports: [DatePipe, SectorAudioComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ipo-ai" aria-labelledby="ipo-ai-title">
      <header class="detail-header">
        <div>
          <div class="title-line">
            <h3 id="ipo-ai-title">AI analysis</h3>
            @if (age(); as age) {
              <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }} · {{ age.advice }}</span>
            }
          </div>
          @if (shown(); as analysis) {
            <p class="updated">Last updated {{ analysis.generatedAt | date:'medium' }} by {{ names[analysis.provider] }}</p>
          }
        </div>
        <div class="detail-actions">
          @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
            <app-sector-audio [market]="listing().market === 'US' ? 'US' : 'INDIA'" [sectorName]="listing().name"
              [report]="reportElement()?.nativeElement" />
          }
          <div role="group" aria-label="AI provider of the analysis">
            @for (provider of providers; track provider) {
              <button type="button" class="research-button" [attr.aria-pressed]="provider === shownProvider()"
                [disabled]="!state() || busy()" (click)="pick(provider)">
                {{ names[provider] }}{{ isSaved(provider) ? ' ✓' : '' }}</button>
            }
          </div>
          <button type="button" class="research-button primary" [disabled]="!state() || busy()"
            (click)="fetchNew()">{{ shown() ? '↻ Fetch new' : 'Analyse with ' + names[shownProvider()] }}</button>
        </div>
      </header>
      @if (!state() && !error()) { <app-ai-progress title="Loading the saved analysis…" /> }
      @if (requesting() && !isWriting()) {
        <app-ai-progress [title]="'Asking ' + names[shownProvider()] + ' to write the analysis…'"
          hint="The request is being sent. Please keep this page open." />
      }
      @if (isWriting()) {
        <app-ai-progress [title]="writingNames() + ' is writing the analysis…'"
          hint="This can take a minute or two. It appears here by itself when it is ready." />
      }
      @for (failure of state()?.failures ?? []; track failure.provider) {
        <p class="research-error" role="alert">{{ failure.message }}.</p>
      }
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }}
          <button type="button" class="research-button" (click)="load()">Check again</button></p>
      }
      @if (shown(); as analysis) {
        <p class="research-note">Model: {{ analysis.model }}. AI-generated from the model's training data and the
          facts above, not from the prospectus: figures can be outdated or wrong. Not investment advice.</p>
        <div #report>
        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Summary</h4>
            <p>{{ analysis.content.summary }}</p>
            @if (analysis.content.businessModel) {
              <h4>How it earns</h4>
              <p>{{ analysis.content.businessModel }}</p>
            }
          </section>
          @if (analysis.content.verdict; as verdict) {
            <section class="card research-card">
              <h4>Risk level <span class="ipo-level" [attr.data-level]="verdict.riskLevel">{{ verdict.riskLevel.replace('_', ' ') }}</span></h4>
              @if (verdict.suitedFor) { <p><strong>May suit:</strong> {{ verdict.suitedFor }}</p> }
              @if (verdict.reasoning) { <p>{{ verdict.reasoning }}</p> }
            </section>
          }
          @if (analysis.content.valuation; as valuation) {
            <section class="card research-card">
              <h4>Valuation <span class="ipo-level" [attr.data-level]="valuation.assessment">{{ valuation.assessment }}</span></h4>
              @if (valuation.reasoning) { <p>{{ valuation.reasoning }}</p> }
              @if (analysis.content.peers.length) {
                <h4>Listed peers</h4>
                <ul class="ipo-ai-list">
                  @for (peer of analysis.content.peers; track peer.name) {
                    <li><div class="head">{{ peer.name }}@if (peer.symbol) { <span class="tile-note">{{ peer.symbol }}</span> }</div>
                      @if (peer.comparison) { <div class="note">{{ peer.comparison }}</div> }</li>
                  }
                </ul>
              }
            </section>
          }
          @if (analysis.content.highlights.length) {
            <section class="card research-card">
              <h4>Key numbers</h4>
              <dl class="ipo-facts">
                @for (item of analysis.content.highlights; track item.label) {
                  <div><dt>{{ item.label }}</dt><dd>{{ item.value }}@if (item.note) { <small class="tile-note"> · {{ item.note }}</small> }</dd></div>
                }
              </dl>
            </section>
          }
          @if (analysis.content.useOfProceeds.length) {
            <section class="card research-card">
              <h4>Use of proceeds</h4>
              <ul class="ipo-ai-list">
                @for (item of analysis.content.useOfProceeds; track item.purpose) {
                  <li><div class="head">{{ item.purpose }}@if (item.sharePercent !== null) { <span class="tile-note">{{ item.sharePercent }}%</span> }</div>
                    @if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (analysis.content.strengths.length) {
            <section class="card research-card">
              <h4>Strengths</h4>
              <ul class="ipo-ai-list">
                @for (item of analysis.content.strengths; track item.title) {
                  <li><div class="head">{{ item.title }}</div>@if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (analysis.content.risks.length) {
            <section class="card research-card">
              <h4>Risks</h4>
              <ul class="ipo-ai-list">
                @for (item of analysis.content.risks; track item.title) {
                  <li><div class="head">{{ item.title }}<span class="ipo-level" [attr.data-level]="item.level">{{ item.level }}</span></div>
                    @if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (analysis.content.redFlags.length) {
            <section class="card research-card">
              <h4>Red flags to look for</h4>
              <ul class="ipo-ai-check">
                @for (flag of analysis.content.redFlags; track flag) { <li>{{ flag }}</li> }
              </ul>
            </section>
          }
          @if (analysis.content.checklist.length) {
            <section class="card research-card">
              <h4>Check in the prospectus</h4>
              <ul class="ipo-ai-check">
                @for (item of analysis.content.checklist; track item) { <li>{{ item }}</li> }
              </ul>
            </section>
          }
        </div>
        @if (analysis.content.notes) { <p class="research-note">{{ analysis.content.notes }}</p> }
        </div>
      } @else if (state() && !isWriting()) {
        <p class="research-note">No {{ names[shownProvider()] }} analysis is saved for this IPO. Choose
          {{ names[shownProvider()] }} or the button to write one; it uses the provider's free quota.</p>
      }
    </section>
  `,
})
export class IpoAnalysisComponent {
  readonly listing = input.required<IpoListing>();
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<IpoAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed<IpoAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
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
    merge(opened$, this.actions$).pipe(
      tap(() => this.error.set('')),
      switchMap(({ call, fallback }) => call.pipe(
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
      )),
      takeUntilDestroyed(),
    ).subscribe();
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
