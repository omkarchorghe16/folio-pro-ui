import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { MfAnalyses, MfAnalysis, MfSubjectKind } from '../../core/models/mutual-fund.models';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice,
} from '../../core/models/sector-research.models';
import { MutualFundAnalysisService } from '../../core/services/mutual-fund-analysis.service';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';
import { SectorAudioComponent } from '../sectors/sector-audio.component';

interface Action {
  call: Observable<MfAnalyses>;
  fallback: string;
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one mutual fund category or one fund from Gemini or Groq, written with the catalog's own figures. Saved analyses are shown at once; a provider
 * is called only when the user picks one without a saved analysis or chooses Fetch new, because each call uses free quota.
 */
@Component({
  selector: 'app-mf-analysis',
  standalone: true,
  imports: [DatePipe, SectorAudioComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ipo-ai" aria-labelledby="mf-ai-title">
      <header class="detail-header">
        <div>
          <div class="title-line">
            <h2 id="mf-ai-title">AI analysis</h2>
            @if (age(); as age) {
              <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }} · {{ age.advice }}</span>
            }
          </div>
          <p class="updated">{{ kind() === 'FUND' ? 'Fund' : 'Category' }}: {{ name() }}@if (shown(); as analysis) {
            · Last updated {{ analysis.generatedAt | date:'medium' }} by {{ names[analysis.provider] }}}</p>
        </div>
        <div class="detail-actions">
          @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
            <app-sector-audio market="INDIA" [sectorName]="name()" [report]="reportElement()?.nativeElement" />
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
        @let c = analysis.content;
        <p class="research-note">Model: {{ analysis.model }}. AI-generated from the fund data saved here plus the model's
          training data: figures the model adds itself can be outdated or wrong. Not investment advice.</p>
        <div #report>
        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Summary</h4>
            <p>{{ c.summary }}</p>
            @if (c.whatItIs) { <h4>{{ kind() === 'FUND' ? 'What the fund does' : 'What the category holds' }}</h4><p>{{ c.whatItIs }}</p> }
            @if (c.portfolio) { <h4>Portfolio</h4><p>{{ c.portfolio }}</p> }
          </section>
          @if (c.verdict; as verdict) {
            <section class="card research-card">
              <h4>Verdict</h4>
              <dl class="ipo-facts">
                <div><dt>Attractiveness</dt><dd><span class="ipo-level" [attr.data-level]="verdict.attractiveness">{{ verdict.attractiveness }}</span></dd></div>
                <div><dt>Risk</dt><dd><span class="ipo-level" [attr.data-level]="verdict.riskLevel">{{ text(verdict.riskLevel) }}</span></dd></div>
                <div><dt>Cost</dt><dd>{{ verdict.cost }}</dd></div>
                <div><dt>Opportunity</dt><dd><span class="ipo-level" [attr.data-level]="verdict.opportunity">{{ verdict.opportunity }}</span></dd></div>
              </dl>
              @if (verdict.reasoning) { <p>{{ verdict.reasoning }}</p> }
              @if (verdict.researchFurther.length) {
                <h4>Research further</h4>
                <ul class="ipo-ai-check">@for (item of verdict.researchFurther; track item) { <li>{{ item }}</li> }</ul>
              }
              @if (verdict.avoid.length) {
                <h4>Avoid</h4>
                <ul class="ipo-ai-check">@for (item of verdict.avoid; track item) { <li>{{ item }}</li> }</ul>
              }
            </section>
          }
          @if (c.keyFacts.length) {
            <section class="card research-card">
              <h4>Key facts</h4>
              <dl class="ipo-facts">
                @for (item of c.keyFacts; track item.label) {
                  <div><dt>{{ item.label }}</dt><dd>{{ item.value }}@if (item.note) { <small class="tile-note"> · {{ item.note }}</small> }</dd></div>
                }
              </dl>
            </section>
          }
          @if (c.funds.length) {
            <section class="card research-card">
              <h4>Funds worth knowing</h4>
              <ul class="ipo-ai-list">
                @for (item of c.funds; track $index) {
                  <li><div class="head">{{ item.name }}@if (item.amc) { <span class="tile-note">{{ item.amc }}</span> }</div>
                    @if (item.note) { <div class="note">{{ item.note }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.performance; as performance) {
            <section class="card research-card">
              <h4>Performance@if (performance.asOf) { <span class="tile-note"> as of {{ performance.asOf }}</span> }</h4>
              @if (performance.summary) { <p>{{ performance.summary }}</p> }
              @if (performance.risk.length) {
                <dl class="ipo-facts">@for (item of performance.risk; track item.label) { <div><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div> }</dl>
              }
            </section>
          }
          @if (c.drivers.length) {
            <section class="card research-card">
              <h4>What helps or hurts it</h4>
              <ul class="ipo-ai-list">
                @for (item of c.drivers; track item.title) {
                  <li><div class="head">{{ item.title }}<span class="tile-note">{{ item.effect.toLowerCase() }} · {{ item.impact.toLowerCase() }} impact</span></div>
                    @if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.risks.length) {
            <section class="card research-card">
              <h4>Risks</h4>
              <ul class="ipo-ai-list">
                @for (item of c.risks; track item.title) {
                  <li><div class="head">{{ item.title }}<span class="ipo-level" [attr.data-level]="item.level">{{ item.level }}</span></div>
                    @if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.alternatives.length) {
            <section class="card research-card">
              <h4>{{ kind() === 'FUND' ? 'Similar funds' : 'Related categories' }}</h4>
              <ul class="ipo-ai-list">
                @for (item of c.alternatives; track $index) {
                  <li><div class="head">{{ item.name }}@if (item.amc) { <span class="tile-note">{{ item.amc }}</span> }</div>
                    @if (item.note) { <div class="note">{{ item.note }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.suitability || c.taxation) {
            <section class="card research-card">
              <h4>Who it suits and tax</h4>
              @if (c.suitability) { <p><strong>Suits:</strong> {{ c.suitability }}</p> }
              @if (c.taxation) { <p><strong>Tax:</strong> {{ c.taxation }}</p> }
            </section>
          }
        </div>
        @if (c.notes) { <p class="research-note">{{ c.notes }}</p> }
        </div>
      } @else if (state() && !busy()) {
        <p class="research-note">No {{ names[shownProvider()] }} analysis is saved for this {{ kind() === 'FUND' ? 'fund' : 'category' }}.
          Choose {{ names[shownProvider()] }} or the button to write one; it uses the provider's free quota.</p>
      }
    </section>
  `,
})
export class MfAnalysisComponent {
  readonly kind = input.required<MfSubjectKind>();
  /** The category key or the fund's scheme code. */
  readonly key = input.required<string>();
  readonly name = input.required<string>();
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<MfAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed<MfAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly service = inject(MutualFundAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = combineLatest([toObservable(this.kind), toObservable(this.key)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
      }),
      map((): Action => ({ call: this.service.getAnalyses(this.kind(), this.key()), fallback: 'The analysis could not be loaded.' })),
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

  text = label;

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  load(): void {
    this.actions$.next({ call: this.service.getAnalyses(this.kind(), this.key()), fallback: 'The analysis could not be loaded.' });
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
      call: this.service.requestAnalysis(this.kind(), this.key(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: MfAnalyses): Observable<MfAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.kind(), this.key())) : of(state);
  }
}
