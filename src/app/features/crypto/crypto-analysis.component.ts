import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { CryptoAnalyses, CryptoAnalysis, CryptoSubject, CryptoSubjectKind } from '../../core/models/crypto.models';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice,
} from '../../core/models/sector-research.models';
import { CryptoAnalysisService } from '../../core/services/crypto-analysis.service';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { toAnalysisAge } from '../sectors/analysis-age';
import { SectorAudioComponent } from '../sectors/sector-audio.component';

interface Action {
  call: Observable<CryptoAnalyses>;
  fallback: string;
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one coin or one group of coins from Gemini or Groq. Saved analyses are shown at once; a provider
 * is called only when the user picks one without a saved analysis or chooses Fetch new, because each call uses free quota.
 */
@Component({
  selector: 'app-crypto-analysis',
  standalone: true,
  imports: [DatePipe, SectorAudioComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ipo-ai" aria-labelledby="crypto-ai-title">
      <header class="detail-header">
        <div>
          <div class="title-line">
            <h2 id="crypto-ai-title">{{ name() }}@if (symbol()) { <span class="tile-note"> {{ symbol() }}</span> }</h2>
            @if (age(); as age) {
              <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }} · {{ age.advice }}</span>
            }
          </div>
          <p class="updated">{{ kind() === 'COIN' ? 'Coin' : 'Group of coins' }}@if (shown(); as analysis) {
            · Last updated {{ analysis.generatedAt | date:'medium' }} by {{ names[analysis.provider] }}}</p>
        </div>
        <div class="detail-actions">
          @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
            <app-sector-audio market="US" [sectorName]="name()" [report]="reportElement()?.nativeElement" />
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
        <p class="research-note">Model: {{ analysis.model }}. AI-generated from the model's training data, with no live
          data: prices and figures can be outdated or wrong. Crypto is very volatile. Not investment advice.</p>
        <div #report>
        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Summary</h4>
            <p>{{ c.summary }}</p>
            @if (c.whatItIs) { <h4>What it is</h4><p>{{ c.whatItIs }}</p> }
            @if (c.useCases.length) {
              <h4>Used for</h4>
              <ul class="ipo-ai-check">@for (item of c.useCases; track item) { <li>{{ item }}</li> }</ul>
            }
          </section>
          @if (c.verdict; as verdict) {
            <section class="card research-card">
              <h4>Verdict</h4>
              <dl class="ipo-facts">
                <div><dt>Attractiveness</dt><dd><span class="ipo-level" [attr.data-level]="verdict.attractiveness">{{ verdict.attractiveness }}</span></dd></div>
                <div><dt>Risk</dt><dd><span class="ipo-level" [attr.data-level]="verdict.riskLevel">{{ text(verdict.riskLevel) }}</span></dd></div>
                <div><dt>Maturity</dt><dd>{{ text(verdict.maturity) }}</dd></div>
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
          @if (c.stats.length) {
            <section class="card research-card">
              <h4>At a glance</h4>
              <dl class="ipo-facts">
                @for (item of c.stats; track item.label) {
                  <div><dt>{{ item.label }}</dt><dd>{{ item.value }}@if (item.note) { <small class="tile-note"> · {{ item.note }}</small> }</dd></div>
                }
              </dl>
            </section>
          }
          @if (c.coins.length) {
            <section class="card research-card">
              <h4>Coins worth knowing</h4>
              <ul class="ipo-ai-list">
                @for (item of c.coins; track $index) {
                  <li><div class="head">{{ item.name || item.symbol }}@if (item.name && item.symbol) { <span class="tile-note">{{ item.symbol }}</span> }</div>
                    @if (item.note) { <div class="note">{{ item.note }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.technology.length) {
            <section class="card research-card">
              <h4>Technology</h4>
              <ul class="ipo-ai-list">
                @for (item of c.technology; track item.title) {
                  <li><div class="head">{{ item.title }}</div>@if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.tokenomics; as tokenomics) {
            <section class="card research-card">
              <h4>Supply and tokenomics</h4>
              @if (tokenomics.summary) { <p>{{ tokenomics.summary }}</p> }
              @if (tokenomics.metrics.length) {
                <dl class="ipo-facts">
                  @for (item of tokenomics.metrics; track item.label) {
                    <div><dt>{{ item.label }}</dt><dd>{{ item.value }}@if (item.note) { <small class="tile-note"> · {{ item.note }}</small> }</dd></div>
                  }
                </dl>
              }
            </section>
          }
          @if (c.performance; as performance) {
            <section class="card research-card">
              <h4>Price behaviour@if (performance.asOf) { <span class="tile-note"> as of {{ performance.asOf }}</span> }</h4>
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
          @if (c.drivers.length) {
            <section class="card research-card">
              <h4>What moves the price</h4>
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
          @if (c.competitors.length) {
            <section class="card research-card">
              <h4>Competitors</h4>
              <ul class="ipo-ai-list">
                @for (item of c.competitors; track item.name) {
                  <li><div class="head">{{ item.name }}@if (item.symbol) { <span class="tile-note">{{ item.symbol }}</span> }</div>
                    @if (item.comparison) { <div class="note">{{ item.comparison }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.regulation || c.security) {
            <section class="card research-card">
              <h4>Regulation and security</h4>
              @if (c.regulation) { <p><strong>Regulation:</strong> {{ c.regulation }}</p> }
              @if (c.security) { <p><strong>Security:</strong> {{ c.security }}</p> }
            </section>
          }
          @if (c.developments.length) {
            <section class="card research-card">
              <h4>Recent developments</h4>
              <ul class="ipo-ai-list">
                @for (item of c.developments; track item.title) {
                  <li><div class="head">{{ item.title }}@if (item.period) { <span class="tile-note">{{ item.period }}</span> }</div>
                    @if (item.detail) { <div class="note">{{ item.detail }}</div> }</li>
                }
              </ul>
            </section>
          }
        </div>
        @if (c.notes) { <p class="research-note">{{ c.notes }}</p> }
        </div>
      } @else if (state() && !busy()) {
        <p class="research-note">No {{ names[shownProvider()] }} analysis is saved for this {{ kind() === 'COIN' ? 'coin' : 'group' }}.
          Choose {{ names[shownProvider()] }} or the button to write one; it uses the provider's free quota.</p>
      }
    </section>
  `,
})
export class CryptoAnalysisComponent {
  readonly kind = input.required<CryptoSubjectKind>();
  readonly name = input.required<string>();
  /** The coin's ticker; empty for a group. */
  readonly symbol = input<string | null>(null);
  /** Tickers of the coins kept in a group; the prompt shows them. */
  readonly symbols = input<string[]>([]);
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<CryptoAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed<CryptoAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly service = inject(CryptoAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    // The symbols are not watched: a coin added to the group must not reload (and so hide) the analysis.
    const opened$ = combineLatest([toObservable(this.kind), toObservable(this.name), toObservable(this.symbol)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
      }),
      map((): Action => ({ call: this.service.getAnalyses(this.subject()), fallback: 'The analysis could not be loaded.' })),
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

  private subject(): CryptoSubject {
    return { kind: this.kind(), name: this.name(), symbol: this.symbol(), symbols: this.symbols() };
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: CryptoAnalyses): Observable<CryptoAnalyses> {
    return state.pending.length ? concat(of(state), this.service.watchPending(this.subject())) : of(state);
  }
}
