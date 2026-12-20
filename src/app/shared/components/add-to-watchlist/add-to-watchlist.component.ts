import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { AddToWatchlistDialogComponent } from './add-to-watchlist-dialog.component';
import { watchlistSymbol } from './watchlist-symbol';

/** The small + beside a ticker: it asks which watchlist to save the stock or ETF to. */
@Component({
  selector: 'app-add-to-watchlist',
  standalone: true,
  imports: [AddToWatchlistDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ticker(); as ticker) {
      <button
        type="button"
        class="secondary-button icon-only compact"
        title="Add to a watchlist"
        [attr.aria-label]="'Add ' + ticker + ' to a watchlist'"
        (click)="open.set(true)"
      >
        +
      </button>
      @if (open()) {
        <!-- The popup is loaded on first click, which keeps it out of the first download. -->
        @defer (on immediate) {
          <app-add-to-watchlist-dialog [market]="market()" [symbol]="ticker" [name]="name()" (closed)="open.set(false)" />
        }
      }
    }
  `,
  styles: [':host { display:inline-block; margin-left:6px; vertical-align:middle; } @media print { :host { display:none; } }'],
})
export class AddToWatchlistComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly symbol = input<string | null | undefined>(null);
  /** As the page writes it; the symbol list's name is preferred. */
  readonly name = input<string | null | undefined>(null);

  readonly open = signal(false);
  readonly ticker = computed(() => watchlistSymbol(this.market(), this.symbol()));
}
