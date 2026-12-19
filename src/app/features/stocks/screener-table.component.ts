import { DecimalPipe } from '@angular/common';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ScreenerStock } from '../../core/screener/screener.models';
import { ResearchMarket } from '../../core/sectors/sector-research.models';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';

/** The stocks of one AI screen. Text is shown as text; a figure the AI did not know shows "—". */
@Component({
  selector: 'app-screener-table',
  standalone: true,
  imports: [StockLinkComponent, AddToWatchlistComponent, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './screener-table.component.html',
  styleUrl: './screener-table.component.scss',
})
export class ScreenerTableComponent {
  readonly market = input.required<ResearchMarket>();
  readonly rows = input.required<readonly ScreenerStock[]>();

  /** The watchlist pages call India "India". */
  readonly watchlistMarket = computed(() => (this.market() === 'INDIA' ? 'India' : 'US'));
}
