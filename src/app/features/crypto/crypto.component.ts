import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { CollapsedSections } from '../../shared/state/collapsed-sections';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { Choice, ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { ShowTopOnChangeDirective } from '../../shared/directives/show-top-on-change.directive';
import { CryptoAnalysisComponent } from './crypto-analysis.component';
import { CryptoCatalogStore } from './crypto-catalog-store';
import { CryptoDialogComponent } from './crypto-dialog.component';
import { CryptoGroupView, viewGroups } from './crypto-view';

type MenuList = 'favorites' | 'all';
/** How many coins an opened group shows before Show all. */
const SHORT_LIST = 10;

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
    ShellComponent,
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
  readonly filter = signal('');
  /** The coin whose analysis is shown; it replaces the selected group. */
  readonly selectedCoinId = signal<number | null>(null);
  /** The group whose analysis is shown. */
  readonly selectedGroupId = signal<number | null>(null);
  /** The one open group of each list: opening another closes it. */
  readonly openGroup = signal<number | null>(null);
  readonly openFavorite = signal<number | null>(null);
  /** Whether the open group shows all its coins. */
  readonly isFullList = signal(false);
  /** Whether the drag handles show. */
  readonly isArranging = signal(false);
  readonly sections = inject(CollapsedSections);
  /** Which dialog is open. */
  readonly dialog = signal<'group' | 'coin' | null>(null);

  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.store.catalog() && !this.isFiltering() && !this.store.isLoading());
  readonly views = computed(() => viewGroups(this.store.allGroups(), this.store.coinById(), this.filter()));
  /** The favorite groups with their coins, for the list on top. A starred coin stays under its own group. */
  readonly favoriteViews = computed(() => this.views().filter((view) => view.group.favorite));
  /** The starred coins, each once, by ticker. */
  readonly favoriteCoins = computed(() =>
    [...this.store.coinById().values()].filter((coin) => coin.favorite).sort((first, second) => first.symbol.localeCompare(second.symbol)),
  );
  readonly hasFavorites = computed(() => !!this.favoriteCoins().length || !!this.favoriteViews().length);
  readonly listChoices: readonly Choice<MenuList>[] = [
    { value: 'favorites', label: 'Favorites' },
    { value: 'all', label: 'All' },
  ];
  private readonly hasLoaded = computed(() => !!this.store.catalog());
  /** Opens on the favorites when there are any. Decided once, when the coins arrive, so that a click on a star does not switch the list. */
  private readonly list = linkedSignal<boolean, MenuList>({
    source: this.hasLoaded,
    computation: () => (untracked(this.hasFavorites) ? 'favorites' : 'all'),
  });
  /** A filter always searches every coin. */
  readonly shownList = computed<MenuList>(() => (this.isFiltering() ? 'all' : this.list()));
  readonly selectedGroup = computed(() => this.store.allGroups().find((group) => group.id === this.selectedGroupId()) ?? null);
  readonly selectedCoin = computed(() => this.store.coinById().get(this.selectedCoinId() ?? -1) ?? null);

  private readonly injector = inject(Injector);

  readonly reorder = new RowReorder({
    canReorder: () => this.canReorder(),
    snapshot: () => this.store.catalog(),
    restore: (catalog) => this.store.catalog.set(catalog),
  });

  ngOnInit(): void {
    this.store.load();
  }

  showList(list: MenuList): void {
    this.list.set(list);
    this.isArranging.set(false);
    if (list === 'favorites') {
      this.filter.set('');
    }
  }

  isSectionOpen(title: string): boolean {
    return this.sections.isOpen(`Crypto ${title}`);
  }

  /** Shows the group's analysis and opens its coins, closing the group that was open; a click on the open one closes it. */
  selectGroup(group: CryptoGroup, event: Event): void {
    this.keepInPlace(event.currentTarget as HTMLElement);
    this.selectedGroupId.set(group.id);
    this.selectedCoinId.set(null);
    this.isFullList.set(false);
    const open = this.shownList() === 'favorites' ? this.openFavorite : this.openGroup;
    open.update((id) => (id === group.id ? null : group.id));
  }

  /** Whether the group is long enough for Show all. A filter and Arrange need every coin. */
  canShorten(view: CryptoGroupView): boolean {
    return view.coins.length > SHORT_LIST && !this.isFiltering() && !this.isArranging();
  }

  coinsShown(view: CryptoGroupView): CryptoCoin[] {
    return this.canShorten(view) && !this.isFullList() ? view.coins.slice(0, SHORT_LIST) : view.coins;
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
    return this.isFiltering() || this.openGroup() === group.id;
  }

  /** Scrolls the menu so that the clicked row stays under the pointer when a list above it closes. */
  private keepInPlace(row: HTMLElement): void {
    const menu = row.closest('nav')!;
    const placeInMenu = () => row.getBoundingClientRect().top - menu.getBoundingClientRect().top;
    const before = placeInMenu();
    afterNextRender(() => (menu.scrollTop += placeInMenu() - before), { injector: this.injector });
  }

  /** Shows what was added. */
  afterAdd(): void {
    this.showList('all');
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
