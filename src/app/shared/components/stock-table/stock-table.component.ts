import { DecimalPipe } from '@angular/common';
import { StockLinkComponent } from '../stock-link/stock-link.component';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { StockRow } from '../../../core/sectors/sector-research.models';
import { AddToWatchlistComponent } from '../add-to-watchlist/add-to-watchlist.component';

const SIZES: readonly { key: StockRow['capSize']; name: string }[] = [
  { key: 'LARGE', name: 'Large cap' },
  { key: 'MID', name: 'Mid cap' },
  { key: 'SMALL', name: 'Small cap' },
  { key: '', name: 'Size not known' },
];

/**
 * The stocks of an AI analysis in one table: grouped by large, mid and small cap, the largest weight first. It scrolls
 * inside its card, so thirty rows take no more room than ten.
 */
@Component({
  selector: 'app-stock-table',
  standalone: true,
  imports: [StockLinkComponent, AddToWatchlistComponent, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-table.component.html',
  styleUrl: './stock-table.component.scss',
})
export class StockTableComponent {
  /** Adds the + beside each ticker; without it there is none. */
  readonly market = input<WatchlistMarket | null>(null);
  readonly rows = input.required<readonly StockRow[]>();
  /** What the weight is a share of: "sector" or "ETF". */
  readonly weightOf = input.required<string>();
  /** The heading of the column saying what the company does. */
  readonly groupHeading = input('Sector');

  readonly groups = computed(() =>
    SIZES.map(({ key, name }) => {
      const rows = this.rows()
        .filter((row) => (row.capSize || '') === key)
        .sort((first, second) => (second.weightPercent ?? -1) - (first.weightPercent ?? -1));
      const weights = rows.map((row) => row.weightPercent).filter((weight): weight is number => weight !== null);
      return { name, rows, weight: weights.length ? weights.reduce((sum, weight) => sum + weight, 0) : null };
    }).filter((group) => group.rows.length),
  );
}
