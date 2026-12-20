import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { watchlistSymbol } from '../add-to-watchlist/watchlist-symbol';

/**
 * Makes a company name or ticker in an AI answer a link to the full analysis of that stock or ETF (`/stock/:market/:symbol`),
 * opened in another tab. Without a ticker that can be opened, the text is shown as it is. Styles: below.
 */
@Component({
  selector: 'app-stock-link',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      color: inherit;
      text-decoration: underline dotted;
      text-underline-offset: 3px;
    }
    a:hover {
      color: var(--color-accent);
      text-decoration-style: solid;
    }
    a:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
      border-radius: 2px;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
  template: `
    <ng-template #text><ng-content /></ng-template>
    @if (target(); as link) {
      <a [routerLink]="link.path" target="_blank" rel="noopener" [title]="'Open the full analysis of ' + link.symbol + ' in a new tab'"
        ><ng-container [ngTemplateOutlet]="text" /><span class="visually-hidden">
          (full analysis of {{ link.symbol }}, opens in a new tab)</span
        ></a
      >
    } @else {
      <ng-container [ngTemplateOutlet]="text" />
    }
  `,
})
export class StockLinkComponent {
  /** US or India, in any spelling the pages use (US, India, INDIA). */
  readonly market = input<string | null | undefined>(null);
  readonly symbol = input<string | null | undefined>(null);

  readonly target = computed(() => {
    const market = (this.market() ?? '').toUpperCase() === 'INDIA' ? 'India' : this.market() ? 'US' : null;
    const symbol = market ? watchlistSymbol(market, this.symbol()) : null;
    return market && symbol ? { symbol, path: ['/stock', market.toLowerCase(), symbol] } : null;
  });
}
