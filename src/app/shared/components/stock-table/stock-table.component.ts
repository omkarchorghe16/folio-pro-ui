import { DecimalPipe } from '@angular/common';
import { StockLinkComponent } from '../stock-link/stock-link.component';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { StockRow } from '../../../core/sectors/sector-research.models';
import { SplitStripComponent, StripPart } from '../analysis-visuals/split-strip.component';
import { AddToWatchlistComponent } from '../add-to-watchlist/add-to-watchlist.component';

const SIZES: readonly { key: StockRow['capSize']; name: string }[] = [
  { key: 'LARGE', name: 'Large cap' },
  { key: 'MID', name: 'Mid cap' },
  { key: 'SMALL', name: 'Small cap' },
  { key: '', name: 'Size not known' },
];

/**
 * The stocks of an AI analysis in one table: grouped by large, mid and small cap, the largest weight first. It is as
 * wide as its content; many rows scroll under the header.
 */
@Component({
  selector: 'app-stock-table',
  standalone: true,
  imports: [SplitStripComponent, StockLinkComponent, AddToWatchlistComponent, DecimalPipe],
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

  /** The sizes against each other, by weight; none when a size has no weights. */
  readonly split = computed<StripPart[]>(() => {
    const groups = this.groups();
    const tones = ['one', 'two', 'three'] as const;
    return groups.length > tones.length || groups.some((group) => !group.weight)
      ? []
      : groups.map(({ name, weight }, index) => ({ text: `${name} ${Number(weight!.toFixed(1))}%`, value: weight!, tone: tones[index] }));
  });
}
