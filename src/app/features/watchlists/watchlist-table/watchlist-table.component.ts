import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Injector, Input, Output, afterNextRender, inject } from '@angular/core';
import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatMoney } from '../market-data/profile-values';
import { ResearchLinksComponent } from '../../../shared/components/research-links/research-links.component';
import { websiteUrl } from '../../../shared/utils/research-links';
import { WeekRange, weekRange } from '../market-data/week-range';
import { columnValue, formatCell } from '../column-values';
import { WatchlistColumn, WatchlistColumnKey } from '../watchlist-columns';
import { AppNumberPipe } from '../../../shared/pipes/app-number.pipe';

/** The watchlist's table. It shows the rows it is given and reports what the user clicks. */
@Component({
  selector: 'app-watchlist-table',
  standalone: true,
  imports: [ResearchLinksComponent, CommonModule, AppNumberPipe],
  templateUrl: './watchlist-table.component.html',
  styles: [':host { display:contents; }'],
})
export class WatchlistTableComponent {
  @Input({ required: true }) market: WatchlistMarket = 'US';
  @Input({ required: true }) watchlist!: WatchlistGroup;
  @Input({ required: true }) columns: WatchlistColumn[] = [];
  /** The rows, already sorted. */
  @Input({ required: true }) items: WatchlistItem[] = [];
  @Input() loading = false;
  @Input() sortKey: WatchlistColumnKey | null = null;
  @Input() sortDirection: 'asc' | 'desc' = 'asc';
  /** Symbols the user starred. */
  @Input() favorites: ReadonlySet<string> = new Set();
  @Input() canDelete = false;
  /** False where the Portfolio page is off for the person. */
  @Input() canBuy = false;
  @Input() deletingSymbols: ReadonlySet<string> = new Set();
  @Input({ required: true }) isEtf!: (item: WatchlistItem) => boolean;
  /** Listing exchange by ticker; empty until the symbol list has answered. */
  @Input() exchanges: ReadonlyMap<string, string> = new Map();

  @Output() readonly sortToggled = new EventEmitter<WatchlistColumnKey>();
  @Output() readonly favoriteToggled = new EventEmitter<WatchlistItem>();
  @Output() readonly buyOpened = new EventEmitter<WatchlistItem>();
  @Output() readonly removed = new EventEmitter<WatchlistItem>();
  @Output() readonly descriptionOpened = new EventEmitter<WatchlistItem>();
  @Output() readonly analysisOpened = new EventEmitter<WatchlistItem>();

  readonly getColumnValue = columnValue;
  private readonly injector = inject(Injector);

  sortIndicator(key: WatchlistColumnKey): string {
    if (this.sortKey !== key) {
      return '↕';
    }
    return this.sortDirection === 'asc' ? '▲' : '▼';
  }

  ariaSort(key: WatchlistColumnKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey !== key) {
      return 'none';
    }
    return this.sortDirection === 'asc' ? 'ascending' : 'descending';
  }

  isFavoriteSymbol(item: WatchlistItem): boolean {
    return this.favorites.has(item.symbol);
  }

  /** The row moves to or from the top; the star keeps the keyboard focus, without scrolling the page to it. */
  toggleFavorite(item: WatchlistItem, star: EventTarget | null): void {
    this.favoriteToggled.emit(item);
    afterNextRender(() => (star as HTMLElement | null)?.focus({ preventScroll: true }), { injector: this.injector });
  }

  formatCell(item: WatchlistItem, key: WatchlistColumnKey): string | number {
    return formatCell(item, key, this.watchlist.currency);
  }

  formatMarketCap(item: WatchlistItem, key: WatchlistColumnKey): string {
    return formatMoney(columnValue(item, key), this.watchlist.currency);
  }

  /** The company's own website from its market data; null until one is known. */
  companyWebsite(item: WatchlistItem): string | null {
    return websiteUrl(columnValue(item, 'website'));
  }

  /** The price's place between the 52-week low and high, for the range bar. */
  weekRange(item: WatchlistItem): WeekRange | null {
    return weekRange(item);
  }
}
