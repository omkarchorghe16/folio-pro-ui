import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, concat, map, merge, of, switchMap, tap } from 'rxjs';
import { EtfMarket, EtfShare, EtfTypeAnalyses, EtfTypeAnalysis } from '../../core/models/etf.models';
import {
  AI_PROVIDERS, AI_PROVIDER_NAMES, AiProvider, AiProviderChoice, SectorSegment,
} from '../../core/models/sector-research.models';
import { EtfTypeAnalysisService } from '../../core/services/etf-type-analysis.service';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
import { DonutChartComponent } from '../sectors/donut-chart.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { SectorAudioComponent } from '../sectors/sector-audio.component';

interface Action {
  call: Observable<EtfTypeAnalyses>;
  fallback: string;
}

/** Shares that have a figure, as the segments of a donut. */
export function toSegments(shares: readonly EtfShare[]): SectorSegment[] {
  return shares
    .filter((share): share is EtfShare & { sharePercent: number } => share.sharePercent !== null)
    .map((share) => ({ name: share.name, sharePercent: share.sharePercent }));
}

const label = (value: string): string => value.replace(/_/g, ' ');

/**
 * The AI analysis of one ETF type from Gemini or Groq. Saved analyses are shown at once; a provider is called only
 * when the user picks one without a saved analysis or chooses Fetch new, because each call uses free quota.
 */
@Component({
  selector: 'app-etf-type-analysis',
  standalone: true,
  imports: [DatePipe, DonutChartComponent, SectorAudioComponent, AiProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ipo-ai" aria-labelledby="etf-ai-title">
      <header class="detail-header">
        <div>
          <div class="title-line">
            <h2 id="etf-ai-title">{{ name() }}</h2>
            @if (age(); as age) {
              <span class="age-badge" [attr.data-freshness]="age.freshness">{{ age.label }} · {{ age.advice }}</span>
            }
          </div>
          <p class="updated">{{ market() === 'India' ? 'India' : 'US' }} ETF type@if (shown(); as analysis) {
            · Last updated {{ analysis.generatedAt | date:'medium' }} by {{ names[analysis.provider] }}}</p>
        </div>
        <div class="detail-actions">
          @for (analysis of shown() ? [shown()!] : []; track analysis.provider + analysis.generatedAt) {
            <app-sector-audio [market]="market() === 'India' ? 'INDIA' : 'US'" [sectorName]="name()"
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
        @let c = analysis.content;
        <p class="research-note">Model: {{ analysis.model }}. AI-generated from the model's training data, with no live
          data: figures can be outdated or wrong. Check issuer factsheets. Not investment advice.</p>
        <div #report>
        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Summary</h4>
            <p>{{ c.summary }}</p>
            @if (c.usedFor.length) {
              <h4>Used for</h4>
              <ul class="ipo-ai-check">@for (item of c.usedFor; track item) { <li>{{ item }}</li> }</ul>
            }
            @if (c.boundaries) { <h4>What it is not</h4><p>{{ c.boundaries }}</p> }
          </section>
          @if (c.verdict; as verdict) {
            <section class="card research-card">
              <h4>Verdict</h4>
              <dl class="ipo-facts">
                <div><dt>Attractiveness</dt><dd><span class="ipo-level" [attr.data-level]="verdict.attractiveness">{{ verdict.attractiveness }}</span></dd></div>
                <div><dt>Risk</dt><dd><span class="ipo-level" [attr.data-level]="verdict.riskLevel">{{ text(verdict.riskLevel) }}</span></dd></div>
                <div><dt>Diversification</dt><dd>{{ text(verdict.diversification) }}</dd></div>
                <div><dt>Product quality</dt><dd>{{ text(verdict.productQuality) }}</dd></div>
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
          @if (c.categoryStats.length) {
            <section class="card research-card">
              <h4>Type at a glance</h4>
              <dl class="ipo-facts">
                @for (item of c.categoryStats; track item.label) {
                  <div><dt>{{ item.label }}</dt><dd>{{ item.value }}@if (item.note) { <small class="tile-note"> · {{ item.note }}</small> }</dd></div>
                }
              </dl>
            </section>
          }
          @if (segments(c.composition).length) {
            <section class="card research-card"><h4>What is inside</h4><app-donut-chart [segments]="segments(c.composition)" /></section>
          }
          @if (c.topHoldings.length) {
            <section class="card research-card">
              <h4>Top holdings</h4>
              <ul class="ipo-ai-list">
                @for (item of c.topHoldings; track item.name) {
                  <li><div class="head">{{ item.name }}@if (item.symbol) { <span class="tile-note">{{ item.symbol }}</span> }
                    @if (item.weightPercent !== null) { <span class="tile-note">{{ item.weightPercent }}%</span> }</div>
                    @if (item.note) { <div class="note">{{ item.note }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.lifeCycle; as life) {
            <section class="card research-card">
              <h4>Life cycle</h4>
              <p><strong>{{ text(life.stage) }}</strong> · {{ text(life.nature) }}</p>
              @if (life.reasoning) { <p>{{ life.reasoning }}</p> }
            </section>
          }
          @if (c.performance; as performance) {
            <section class="card research-card">
              <h4>Performance@if (performance.asOf) { <span class="tile-note"> as of {{ performance.asOf }}</span> }</h4>
              <ul class="ipo-ai-list">
                @for (item of performance.returns; track item.period) {
                  <li><div class="head">{{ item.period }}
                    <span class="tile-note">{{ percent(item.categoryPercent) }} vs {{ percent(item.benchmarkPercent) }}</span></div></li>
                }
              </ul>
              @if (performance.risk.length) {
                <dl class="ipo-facts">@for (item of performance.risk; track item.label) { <div><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div> }</dl>
              }
              @if (performance.notes) { <p class="research-note">{{ performance.notes }}</p> }
            </section>
          }
          @if (c.calendarYears.length) {
            <section class="card research-card">
              <h4>Calendar years</h4>
              <dl class="ipo-facts">@for (item of c.calendarYears; track item.year) { <div><dt>{{ item.year }}</dt><dd>{{ percent(item.percent) }}</dd></div> }</dl>
            </section>
          }
          @if (c.valuation; as valuation) {
            <section class="card research-card">
              <h4>Valuation <span class="ipo-level" [attr.data-level]="valuation.assessment">{{ valuation.assessment }}</span></h4>
              <dl class="ipo-facts">@for (item of valuation.metrics; track item.label) { <div><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div> }</dl>
              @if (valuation.reasoning) { <p>{{ valuation.reasoning }}</p> }
            </section>
          }
          @if (c.costs; as costs) {
            <section class="card research-card">
              <h4>Costs and liquidity</h4>
              <dl class="ipo-facts">
                @if (costs.expenseRatio) { <div><dt>Expense ratio</dt><dd>{{ costs.expenseRatio }}</dd></div> }
                @if (costs.tracking) { <div><dt>Tracking</dt><dd>{{ costs.tracking }}</dd></div> }
                @if (costs.liquidity) { <div><dt>Liquidity</dt><dd>{{ costs.liquidity }}</dd></div> }
              </dl>
              @if (costs.hiddenCosts.length) {
                <h4>Hidden costs</h4>
                <ul class="ipo-ai-check">@for (item of costs.hiddenCosts; track item) { <li>{{ item }}</li> }</ul>
              }
            </section>
          }
          @if (c.drivers.length) {
            <section class="card research-card">
              <h4>Drivers</h4>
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
          @if (c.etfs.length) {
            <section class="card research-card">
              <h4>ETFs of this type</h4>
              <ul class="ipo-ai-list">
                @for (item of c.etfs; track $index) {
                  <li><div class="head">{{ item.name || item.symbol }}@if (item.symbol && item.name) { <span class="tile-note">{{ item.symbol }}</span> }
                    <span class="tile-note">{{ item.expenseRatio }}@if (item.aum) { · {{ item.aum }} }</span></div>
                    @if (item.issuer || item.note) { <div class="note">{{ item.issuer }} {{ item.note }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.bestEtfs.length) {
            <section class="card research-card">
              <h4>Best picks</h4>
              <ul class="ipo-ai-list">
                @for (item of c.bestEtfs; track $index) {
                  <li><div class="head">{{ item.name || item.symbol }}@if (item.symbol && item.name) { <span class="tile-note">{{ item.symbol }}</span> }</div>
                    @if (item.reason) { <div class="note">{{ item.reason }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (c.worstEtfs.length) {
            <section class="card research-card">
              <h4>To avoid</h4>
              <ul class="ipo-ai-list">
                @for (item of c.worstEtfs; track $index) {
                  <li><div class="head">{{ item.name || item.symbol }}@if (item.symbol && item.name) { <span class="tile-note">{{ item.symbol }}</span> }</div>
                    @if (item.reason) { <div class="note">{{ item.reason }}</div> }</li>
                }
              </ul>
            </section>
          }
          @if (segments(c.issuers).length) {
            <section class="card research-card"><h4>Issuers</h4><app-donut-chart [segments]="segments(c.issuers)" /></section>
          }
          @if (segments(c.countries).length) {
            <section class="card research-card"><h4>Countries and regions</h4><app-donut-chart [segments]="segments(c.countries)" /></section>
          }
          @if (c.howItWorks.length || c.structure) {
            <section class="card research-card">
              <h4>How it works</h4>
              <ol class="ipo-ai-check">@for (item of c.howItWorks; track item.title) { <li><strong>{{ item.title }}</strong> {{ item.detail }}</li> }</ol>
              @if (c.structure) { <p>{{ c.structure }}</p> }
            </section>
          }
          @if (c.indices.length) {
            <section class="card research-card">
              <h4>Indices tracked</h4>
              <ul class="ipo-ai-list">
                @for (item of c.indices; track item.name) {
                  <li><div class="head">{{ item.name }}@if (item.provider) { <span class="tile-note">{{ item.provider }}</span> }</div>
                    <div class="note">{{ item.constituents }} {{ item.weighting }} {{ item.note }}</div></li>
                }
              </ul>
            </section>
          }
          @if (c.tax; as tax) {
            <section class="card research-card">
              <h4>Tax</h4>
              @if (tax.summary) { <p>{{ tax.summary }}</p> }
              @if (tax.crossBorder) { <p>{{ tax.crossBorder }}</p> }
            </section>
          }
          @if (c.comparisons.length || c.fundAlternatives.length || c.portfolioRole) {
            <section class="card research-card">
              <h4>Alternatives and role</h4>
              @if (c.portfolioRole) { <p>{{ c.portfolioRole }}</p> }
              <ul class="ipo-ai-list">
                @for (item of c.comparisons; track item.name) {
                  <li><div class="head">{{ item.name }}</div>@if (item.comparison) { <div class="note">{{ item.comparison }}</div> }</li>
                }
                @for (item of c.fundAlternatives; track item.name) {
                  <li><div class="head">{{ item.name }}@if (item.provider) { <span class="tile-note">{{ item.provider }}</span> }</div>
                    @if (item.note) { <div class="note">{{ item.note }}</div> }</li>
                }
              </ul>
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
          @if (c.sources.length) {
            <section class="card research-card">
              <h4>Check these sources</h4>
              <ul class="ipo-ai-check">@for (item of c.sources; track item) { <li>{{ item }}</li> }</ul>
            </section>
          }
        </div>
        @if (c.notes) { <p class="research-note">{{ c.notes }}</p> }
        </div>
      } @else if (state() && !isWriting()) {
        <p class="research-note">No {{ names[shownProvider()] }} analysis is saved for this ETF type. Choose
          {{ names[shownProvider()] }} or the button to write one; it uses the provider's free quota.</p>
      }
    </section>
  `,
})
export class EtfTypeAnalysisComponent {
  readonly market = input.required<EtfMarket>();
  readonly name = input.required<string>();
  /** Tickers of the ETFs kept in the type; the prompt shows them. */
  readonly symbols = input<string[]>([]);
  /** What the Listen button reads. */
  readonly reportElement = viewChild<ElementRef<HTMLElement>>('report');

  readonly providers = AI_PROVIDERS;
  readonly names = AI_PROVIDER_NAMES;
  readonly state = signal<EtfTypeAnalyses | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);
  private readonly picked = signal<AiProvider | null>(null);

  /** The picked provider; else the first with a saved analysis, else the one writing, else Gemini. */
  readonly shownProvider = computed<AiProvider>(() => this.picked()
    ?? this.state()?.analyses[0]?.provider ?? this.state()?.pending[0] ?? 'GEMINI');
  readonly shown = computed<EtfTypeAnalysis | undefined>(() =>
    this.state()?.analyses.find((analysis) => analysis.provider === this.shownProvider()));
  readonly age = computed(() => toAnalysisAge(this.shown()?.generatedAt));
  readonly isWriting = computed(() => !!this.state()?.pending.length);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly writingNames = computed(() => (this.state()?.pending ?? []).map((provider) => this.names[provider]).join(' and '));

  private readonly service = inject(EtfTypeAnalysisService);
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action>();

  constructor() {
    const opened$ = combineLatest([toObservable(this.market), toObservable(this.name)]).pipe(
      tap(() => {
        this.state.set(null);
        this.requesting.set(false);
        this.error.set('');
        this.picked.set(null);
      }),
      map(([market, name]): Action => ({
        call: this.service.getAnalyses(market, name), fallback: 'The analysis could not be loaded.',
      })),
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

  segments = toSegments;
  text = label;

  percent(value: number | null): string {
    return value === null ? '—' : `${value}%`;
  }

  isSaved(provider: AiProvider): boolean {
    return !!this.state()?.analyses.some((analysis) => analysis.provider === provider);
  }

  load(): void {
    this.actions$.next({
      call: this.service.getAnalyses(this.market(), this.name()), fallback: 'The analysis could not be loaded.',
    });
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
      call: this.service.requestAnalysis(this.market(), this.name(), this.symbols(), choice),
      fallback: 'A new analysis could not be requested.',
    });
  }

  /** The state, followed by newer ones while a provider is writing. */
  private follow(state: EtfTypeAnalyses): Observable<EtfTypeAnalyses> {
    return state.pending.length
      ? concat(of(state), this.service.watchPending(this.market(), this.name())) : of(state);
  }
}
