import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { toggled } from '../../shared/utils/sets';
import { ShowTopOnChangeDirective } from '../../shared/directives/show-top-on-change.directive';
import { CryptoAnalysisComponent } from './crypto-analysis.component';
import { CryptoCatalogStore } from './crypto-catalog-store';
import { CryptoDialogComponent } from './crypto-dialog.component';
import { viewGroups } from './crypto-view';

/**
 * Crypto page (US only): the user's coins grouped by type (Layer 1, DeFi, Meme coins…), laid out like the ETF and
 * Sectors pages. Groups, coins, order and favorites are saved per user by folio-portfolio-api; the AI analysis of a
 * coin or a group comes from folio-market-feed-svc. Styles: src/styles/_sectors.scss.
 */
@Component({
  selector: 'app-crypto',
  standalone: true,
  imports: [ShellComponent, CryptoDialogComponent, CryptoAnalysisComponent, ShowTopOnChangeDirective],
  providers: [CryptoCatalogStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crypto.component.html',
})
export class CryptoComponent implements OnInit {
  readonly store = inject(CryptoCatalogStore);
  readonly notice = signal('');
  readonly filter = signal('');
  /** The coin whose analysis is shown; it replaces the selected group. */
  readonly selectedCoinId = signal<number | null>(null);
  /** The group whose analysis is shown. */
  readonly selectedGroupId = signal<number | null>(null);
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  /** Which favorite groups are open in the list on top; separate from the main list. */
  private readonly openedFavorites = signal<ReadonlySet<number>>(new Set());
  /** Which dialog is open. */
  readonly dialog = signal<'group' | 'coin' | null>(null);

  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.store.catalog() && !this.isFiltering() && !this.store.isLoading());
  readonly views = computed(() => viewGroups(this.store.allGroups(), this.store.coinById(), this.filter()));
  /** The favorite groups with their coins, for the list on top. A starred coin stays under its own group. */
  readonly favoriteViews = computed(() => this.views().filter((view) => view.group.favorite));
  readonly selectedGroup = computed(() => this.store.allGroups().find((group) => group.id === this.selectedGroupId()) ?? null);
  readonly selectedCoin = computed(() => this.store.coinById().get(this.selectedCoinId() ?? -1) ?? null);

  readonly reorder = new RowReorder({
    canReorder: () => this.canReorder(),
    snapshot: () => this.store.catalog(),
    restore: (catalog) => this.store.catalog.set(catalog),
  });

  ngOnInit(): void {
    this.store.load();
  }

  /** Opens or closes the group and shows its analysis. */
  selectGroup(group: CryptoGroup): void {
    this.pickGroup(group);
    this.toggleGroup(group.id);
  }

  /** Shows the group's analysis without opening or closing its list. */
  pickGroup(group: CryptoGroup): void {
    this.selectedGroupId.set(group.id);
    this.selectedCoinId.set(null);
  }

  selectCoin(id: number): void {
    this.selectedCoinId.set(id);
    this.selectedGroupId.set(null);
  }

  /** The tickers kept in the group, in the saved order. */
  symbolsOf(group: CryptoGroup): string[] {
    const coins = this.store.coinById();
    return group.coinIds.map((id) => coins.get(id)?.symbol).filter((symbol): symbol is string => !!symbol);
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** A filter opens every group it found something in. */
  isExpanded(group: CryptoGroup): boolean {
    return this.isFiltering() || this.opened().has(group.id);
  }

  toggleGroup(groupId: number): void {
    this.opened.update((ids) => toggled(ids, groupId));
  }

  /** Opens or closes a favorite group in the list on top and shows its analysis. */
  selectFavoriteGroup(group: CryptoGroup): void {
    this.pickGroup(group);
    this.openedFavorites.update((ids) => toggled(ids, group.id));
  }

  isFavoriteExpanded(group: CryptoGroup): boolean {
    return this.isFiltering() || this.openedFavorites().has(group.id);
  }

  /** Shows what was added. */
  afterAdd(): void {
    this.dialog.set(null);
    this.notice.set('Added.');
    this.store.load();
  }

  /** A group as a row the handle and the keys can move. */
  groupRow(group: CryptoGroup): ReorderableRow<number> {
    return {
      key: `g${group.id}`,
      id: group.id,
      ids: () => this.store.allGroups().map((other) => other.id),
      selector: (id) => `[data-group-head="${id}"]`,
      moveTo: (place) => this.store.moveGroup(group, place),
      save: () => this.store.saveGroupOrder(group),
    };
  }

  coinRow(group: CryptoGroup, coin: CryptoCoin): ReorderableRow<number> {
    return {
      key: `c${group.id}-${coin.id}`,
      id: coin.id,
      ids: () => this.store.groupNow(group.id)?.coinIds ?? [],
      selector: (id) => `[data-coin-row="${group.id}-${id}"]`,
      moveTo: (place) => this.store.moveCoin(group, coin, place),
      save: () => this.store.saveCoinOrder(group, coin),
    };
  }
}
