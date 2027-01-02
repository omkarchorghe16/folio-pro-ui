import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { CollapsedSections } from '../../shared/state/collapsed-sections';
import { SideMenu } from '../../shared/state/side-menu';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { MenuHeadingComponent } from '../../shared/ui/menu-heading.component';
import { MenuHomeComponent } from '../../shared/ui/menu-home.component';
import { ShowTopOnChangeDirective } from '../../shared/directives/show-top-on-change.directive';
import { CryptoAnalysisComponent } from './crypto-analysis.component';
import { CryptoCatalogStore } from './crypto-catalog-store';
import { CryptoDialogComponent } from './crypto-dialog.component';
import { CryptoLandingComponent } from './crypto-landing.component';
import { viewGroups } from './crypto-view';

/**
 * Crypto page (US only): the user's coins grouped by type (Layer 1, DeFi, Meme coins…), laid out like the ETF and
 * Sectors pages. Groups, coins, order and favorites are saved per user by folio-portfolio-api; the AI analysis of a
 * coin or a group comes from folio-market-feed-svc. Styles: src/styles/_sectors.scss.
 */
@Component({
  selector: 'app-crypto',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ChoiceToggleComponent,
    MenuHeadingComponent,
    ShellComponent,
    MenuHomeComponent,
    LandingCardComponent,
    CryptoLandingComponent,
    CryptoDialogComponent,
    CryptoAnalysisComponent,
    ShowTopOnChangeDirective,
  ],
  providers: [CryptoCatalogStore, CollapsedSections],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crypto.component.html',
})
export class CryptoComponent implements OnInit {
  readonly store = inject(CryptoCatalogStore);
  readonly notice = signal('');
  /** The coin whose analysis is shown; it replaces the selected group. */
  readonly selectedCoinId = signal<number | null>(null);
  /** The group whose analysis is shown. */
  readonly selectedGroupId = signal<number | null>(null);
  /** The one open group of each list: opening another closes it. */
  readonly openGroup = signal<number | null>(null);
  readonly openFavorite = signal<number | null>(null);
  /** Which dialog is open. */
  readonly dialog = signal<'group' | 'coin' | null>(null);

  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.store.catalog() && !this.menu.isFiltering() && !this.store.isLoading());
  readonly views = computed(() => viewGroups(this.store.allGroups(), this.store.coinById(), this.menu.filter()));
  /** The favorite groups with their coins, for the list on top. A starred coin stays under its own group. */
  readonly favoriteViews = computed(() => this.views().filter((view) => view.group.favorite));
  /** The starred coins, each once, by ticker. */
  readonly favoriteCoins = computed(() =>
    [...this.store.coinById().values()].filter((coin) => coin.favorite).sort((first, second) => first.symbol.localeCompare(second.symbol)),
  );
  readonly hasFavorites = computed(() => !!this.favoriteCoins().length || !!this.favoriteViews().length);
  readonly menu: SideMenu = new SideMenu({
    name: 'Crypto',
    hasLoaded: () => !!this.store.catalog(),
    hasFavorites: () => this.hasFavorites(),
    filtersRows: true,
  });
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

  /** Shows the group's analysis and opens its coins, closing the group that was open; a click on the open one closes it. */
  selectGroup(group: CryptoGroup, event: Event): void {
    this.menu.beforeOpening(event);
    this.openGroupAnalysis(group.id);
    const open = this.menu.shownList() === 'favorites' ? this.openFavorite : this.openGroup;
    open.update((id) => (id === group.id ? null : group.id));
  }

  /** Shows the group's analysis without opening or closing its list. */
  openGroupAnalysis(id: number): void {
    this.selectedGroupId.set(id);
    this.selectedCoinId.set(null);
  }

  /** Back to the default view. */
  showHome(): void {
    this.selectedGroupId.set(null);
    this.selectedCoinId.set(null);
  }

  coinRowsOf(group: CryptoGroup): LandingRow[] {
    const coins = this.store.coinById();
    return group.coinIds.flatMap((id) => {
      const coin = coins.get(id);
      return coin ? [{ id: `${id}`, title: coin.symbol, note: coin.name ?? undefined }] : [];
    });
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
    return this.menu.isFiltering() || this.openGroup() === group.id;
  }

  /** Shows what was added. */
  afterAdd(): void {
    this.menu.showList('all');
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
