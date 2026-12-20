import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { TickerCheck } from '../../core/sectors/sector-research.models';

/** The check of this company and ticker, if one was made. */
export function findTickerCheck(checks: readonly TickerCheck[], name: string, symbol: string): TickerCheck | undefined {
  return checks.find((check) => check.name === name && check.symbol === symbol);
}

/** What a failed or passed check says, in words, so that it does not rely on the mark or color. */
export function tickerVerdict(check: TickerCheck): string {
  switch (check.status) {
    case 'MATCH':
      return 'Matches the symbol list';
    case 'OTHER_COMPANY':
      return `Listed as ${check.listedName}`;
    case 'NOT_LISTED':
      return 'Not in the symbol list';
  }
}

const MARKS = { MATCH: '✓', OTHER_COMPANY: '⚠', NOT_LISTED: '?' } as const;

/** A company's ticker with the result of comparing it with the symbol list. Styles: src/styles. */
@Component({
  selector: 'app-ticker-badge',
  standalone: true,
  imports: [StockLinkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (symbol(); as ticker) {
      <span class="ticker"
        ><app-stock-link [market]="market()" [symbol]="ticker">{{ ticker }}</app-stock-link></span
      >
      @if (check(); as result) {
        <span class="ticker-check" [attr.data-status]="result.status" [title]="verdict()">
          <span aria-hidden="true">{{ marks[result.status] }}</span>
          <span [class.visually-hidden]="result.status === 'MATCH'">{{ verdict() }}</span>
        </span>
      }
    } @else {
      —
    }
  `,
})
export class TickerBadgeComponent {
  readonly name = input.required<string>();
  readonly symbol = input<string | null>(null);
  /** When given, the ticker opens the full analysis of the stock in another tab. */
  readonly market = input<string | null>(null);
  readonly checks = input<readonly TickerCheck[]>([]);
  readonly marks = MARKS;
  readonly check = computed(() => findTickerCheck(this.checks(), this.name(), this.symbol() ?? ''));
  readonly verdict = computed(() => {
    const check = this.check();
    return check ? tickerVerdict(check) : '';
  });
}
