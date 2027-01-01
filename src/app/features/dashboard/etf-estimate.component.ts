import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { formatDate } from '../../core/preferences/display-format';
import { FetchAiButtonComponent } from '../../shared/components/fetch-ai-button/fetch-ai-button.component';
import { EtfEstimates } from './etf-estimates';
import { HoldingFactsStore } from './holding-facts-store';

/**
 * Asks the AI for the sizes and sectors of the ETFs whose companies no public report lists; shown only when there are such
 * ETFs. One press fills both the size and the sector cards.
 */
@Component({
  selector: 'app-etf-estimate',
  standalone: true,
  imports: [FetchAiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (etfs().length) {
      <div class="estimate">
        <p>{{ text() }}</p>
        <app-fetch-ai-button [generatedAt]="generatedAt()" [disabled]="state().busy()" (pressed)="ask()"></app-fetch-ai-button>
        <p role="status">{{ state().busy() ? 'Asking the AI…' : state().message() }}</p>
      </div>
    }
  `,
  styles: `
    .estimate {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-3);
    }
    p {
      flex-basis: 100%;
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--text-xs);
    }
    p:empty {
      display: none;
    }
  `,
})
export class EtfEstimateComponent {
  readonly market = input.required<WatchlistMarket>();

  private readonly estimates = inject(EtfEstimates);
  private readonly factsStore = inject(HoldingFactsStore);
  protected readonly state = computed(() => this.estimates.of(this.market()));
  protected readonly etfs = computed(() => this.factsStore.of(this.market()).unreportedEtfs());
  private readonly missing = computed(() => this.etfs().filter(({ symbol }) => !this.state().rows().has(symbol)));
  /** The oldest estimate; null while one is missing, so that the AI can be asked for it. */
  protected readonly generatedAt = computed(() =>
    this.missing().length
      ? null
      : (this.etfs()
          .flatMap(({ symbol }) => this.state().rows().get(symbol)?.generatedAt ?? [])
          .sort()
          .at(0) ?? null),
  );
  protected readonly text = computed(() => {
    const missing = this.missing().map(({ symbol }) => symbol);
    const estimated = this.etfs()
      .filter(({ symbol }) => !missing.includes(symbol))
      .map(({ symbol }) => symbol);
    return [
      estimated.length
        ? `Estimated by AI${this.generatedAt() ? ` on ${formatDate(this.generatedAt())}` : ''}, not reported: ${estimated.join(', ')}.`
        : '',
      missing.length
        ? `No public report lists what these ETFs hold: ${missing.join(', ')}. The AI can estimate their sizes and sectors.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
  });

  /** Only for those without an estimate; when all have one, for all of them again. */
  protected ask(): void {
    this.estimates.estimate(this.market(), this.missing().length ? this.missing() : this.etfs());
  }
}
