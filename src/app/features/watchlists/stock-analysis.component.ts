import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concat, map, merge, of, switchMap, tap } from 'rxjs';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice,
} from '../../core/models/sector-research.models';
import { StockAnalyses, StockAnalysis, StockSubject } from '../../core/models/stock-analysis.models';
import { StockAnalysisService } from '../../core/services/stock-analysis.service';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';

interface Action {
  call: Observable<StockAnalyses>;
  fallback: string;
  /** Opening the popup: when nothing is saved, Gemini (then Groq) is asked once. */
  opening?: boolean;
}

/**
 * The AI analysis of one watchlist stock, in the popup of the Company description column's AI button. A saved
 * analysis is read from the database and shown without calling a provider; only when none is saved is Gemini asked
 * (Groq if Gemini fails), and the answer is saved for next time. Fetch new runs the prompt again on purpose.
 */
@Component({
  selector: 'app-stock-analysis',
  standalone: true,
  imports: [DatePipe, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sectors-page">
    <section class="stock-ai">
      <div class="detail-header">
        <p class="updated">
          @if (shown(); as analysis) {
            Last updated <strong>{{ analysis.generatedAt | date:'medium' }}</strong> by {{ names[analysis.provider] }}
            @if (age(); as age) { <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }}</span> }
            <br><span class="tile-note">Loaded from the saved analysis; no AI call was made to show it.</span>
          } @else if (state() && !busy()) {
            Not analysed yet.
          }
        </p>
        <div class="detail-actions">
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
      </div>
      @if (!state() && !error()) { <app-ai-progress title="Loading the saved analysis…" /> }
      @if (requesting() && !isWriting()) {
        <app-ai-progress [title]="'Asking ' + names[shownProvider()] + ' to write the analysis…'"
          hint="The request is being sent. Please keep this window open." />
      }
      @if (isWriting()) {
        <app-ai-progress [title]="writingNames() + ' is writing the analysis…'"
          hint="This can take a minute or two. It appears here by itself and is saved for next time." />
      }
      @for (failure of state()?.failures ?? []; track failure.provider) {
        <p class="research-error" role="alert">{{ failure.message }}.</p>
      }
      @if (noProvider()) {
        <p class="research-error" role="alert">No AI provider is set up: add a Gemini or Groq API key to
          folio-market-feed-svc.</p>
      }
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }}
          <button type="button" class="research-button" (click)="load()">Check again</button></p>
      }
      @if (shown(); as analysis) {
        @let c = analysis.content;
        <p class="research-note">Model: {{ analysis.model }}. AI-generated from the model's training data, with no live
          data: prices and figures can be outdated or wrong. Not investment advice.</p>
        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Summary</h4>
            <p>{{ c.summary }}</p>
            @if (c.business) { <h4>The business</h4><p>{{ c.business }}</p> }
          </section>
          @if (c.verdict; as verdict) {
            <section class="card research-card">
              <h4>Verdict</h4>
              <dl class="ipo-facts">
                <div><dt>Attractiveness</dt><dd><span class="ipo-level" [attr.data-level]="verdict.attractiveness">{{ verdict.attractiveness }}</span></dd></div>
                <div><dt>Risk</dt><dd><span class="ipo-level" [attr.data-level]="verdict.riskLevel">{{ text(verdict.riskLevel) }}</span></dd></div>
                <div><dt>Valuation</dt><dd><span class="ipo-level" [attr.data-level]="verdict.valuation">{{ verdict.valuation }}</span></dd></div>
                <div><dt>Opportunity</dt><dd><span class="ipo-level" [attr.data-level]="verdict.opportunity">{{ verdict.opportunity }}</span></dd></div>
              </dl>
              @if (verdict.reasoning) { <p>{{ verdict.reasoning }}</p> }
              @if (verdict.researchFurther.length) {
                <h4>Research further</h4>
                <ul class="ipo-ai-check">@for (item of verdict.researchFurther; track item) { <li>{{ item }}</li> }</ul>
              }
              @if (verdict.watch.length) {
                <h4>Watch</h4>
                <ul class="ipo-ai-check">@for (item of verdict.watch; track item) { <li>{{ item }}</li> }</ul>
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
          @if (c.segments.length) {
            <section class="card research-card">
              <h4>Revenue split</h4>
              <ul class="ipo-ai-list">
                @for (item of c.segments; track item.name) {
                  <li><div class="head">{{ item.name }}<span class="tile-note">{{ percent(item.percent) }}</span></div></li>
                }
              </ul>
            </section>
          }
          @if (c.performance; as performance) {
            <section class="card research-card">
              <h4>Share price@if (performance.asOf) { <span class="tile-note"> as of {{ performance.asOf }}</span> }</h4>
              <ul class="ipo-ai-list">
                @for (item of performance.returns; track item.period) {
                  <li><div class="head">{{ item.period }}<span class="tile-note">{{ percent(item.percent) }}</span></div></li>
                }
              </ul>
              @if (performance.risk.length) {
                <dl class="ipo-facts">@for (item of performance.risk; track item.label) { <div><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div> }</dl>
              }
              @if (performance.notes) { <p class="research-note">{{ performance.notes }}</p> }
            </section>
          }
          @if (c.strengths.length || c.weaknesses.length) {
            <section class="card research-card">
              @if (c.strengths.length) {
                <h4>Strengths</h4>
                <ul class="ipo-ai-check">@for (item of c.strengths; track item) { <li>{{ item }}</li> }</ul>
              }
              @if (c.weaknesses.length) {
                <h4>Weaknesses</h4>
                <ul class="ipo-ai-check">@for (item of c.weaknesses; track item) { <li>{{ item }}</li> }</ul>
              }
            </section>
          }
          @if (c.drivers.length) {
            <section class="card research-card">
              <h4>What moves it</h4>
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
          @if (c.peers.length) {
            <section class="card research-card">
              <h4>Peers</h4>
              <ul class="ipo-ai-list">
                @for (item of c.peers; track item.name) {
                  <li><div class="head">{{ item.name }}@if (item.symbol) { <span class="tile-note">{{ item.symbol }}</span> }</div>
                    @if (item.comparison) { <div class="note">{{ item.comparison }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.valuation || c.outlook) {
            <section class="card research-card">
              @if (c.valuation) { <h4>Valuation</h4><p>{{ c.valuation }}</p> }
              @if (c.outlook) { <h4>Outlook</h4><p>{{ c.outlook }}</p> }
            </section>
          }
        </div>
        @if (c.notes) { <p class="research-note">{{ c.notes }}</p> }
      } @else if (state() && !busy() && !noProvider()) {
        <p class="research-note">No {{ names[shownProvider()] }} analysis is saved for this stock.
          Choose {{ names[shownProvider()] }} or the button to write one; it uses the provider's free quota.</p>
      }
    </section>
    </div>
  `,
})
export class StockAnalysisComponent {
  readonly subject = input.required<StockSubject>();

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<StockAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed<StockAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));
  readonly noProvider = computed(() => {
    const state = this.state();
    return !!state && !state.analyses.length && !!state.providers.length
      && state.providers.every((provider) => !provider.configured);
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
        call: this.service.getAnalyses(subject), fallback: 'The analysis could not be loaded.', opening: true,
      })),
    );
    merge(opened$, this.actions$).pipe(
      tap(() => this.error.set('')),
      switchMap(({ call, fallback, opening }) => call.pipe(
        switchMap((state) => this.follow(state)),
        tap((state) => {
          this.requesting.set(false);
          this.state.set(state);
          if (opening && isEmpty(state)) {
            this.request('AUTO');
          }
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

/** Nothing saved, nothing being written, no earlier failure to show, and a provider that can be asked. */
function isEmpty(state: StockAnalyses): boolean {
  return !state.analyses.length && !state.pending.length && !state.failures.length
    && state.providers.some((provider) => provider.configured);
}
