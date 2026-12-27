import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { StockSubject } from '../../core/watchlists/stock-analysis.models';
import { analysisSubject } from './analysis-subject';
import { FAVORITES_LIST_ID, emptyGroup, favoritesGroup, sessionGroup, toWatchlistGroup, withItemsAdded } from './watchlist-lists';
import { loadWatchlistsErrorMessage, marketDataNote, tapetidePauseMessage } from './watchlist-messages';
import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { IndiaMarketService } from '../../core/market/india-market.service';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { TapetideProfileService } from '../../core/market/tapetide-profile.service';
import { UsMarketService } from '../../core/market/us-market.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { WatchlistColumnPreferencesService } from '../../core/watchlists/watchlist-column-preferences.service';
import { WatchlistAddition, WatchlistAdditionsService } from '../../core/watchlists/watchlist-additions.service';
import { ApiWatchlist, WatchlistsService } from '../../core/watchlists/watchlists.service';
import { FocusOnOpenDirective } from '../../shared/directives/focus-on-open.directive';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AddStocksDialogComponent } from './add-stocks-dialog/add-stocks-dialog.component';
import { ConfirmDialogComponent } from '../../shared/ui/confirm-dialog.component';
import { ColumnEditorComponent } from './column-editor/column-editor.component';
import { columnValue } from './column-values';
import { CreateWatchlistDialogComponent } from './create-watchlist-dialog/create-watchlist-dialog.component';
import { isDefaultWatchlist } from './default-watchlist';
import { formatIndiaDate, timestamp } from './market-data/profile-values';
import { EtfMarket } from '../../core/etf/etf.models';
import { EtfAnalysisComponent } from '../etf/etf-analysis.component';
import { StockAnalysisComponent } from './stock-analysis/stock-analysis.component';
import { sortRows } from './table-sorting';
import { WATCHLIST_COLUMNS, WatchlistColumn, WatchlistColumnKey } from './watchlist-columns';
import { WatchlistCsvActionsComponent } from './watchlist-csv-actions/watchlist-csv-actions.component';
import { FavoriteBarComponent } from '../../shared/components/favorite-bar/favorite-bar.component';
import { WatchlistDropdownComponent } from './watchlist-dropdown/watchlist-dropdown.component';
import { WatchlistTableComponent } from './watchlist-table/watchlist-table.component';
import { WatchlistColumnsState } from './watchlist-columns-state';
import { WatchlistFavoriteSymbols } from './watchlist-favorite-symbols';
import { WatchlistMarketData } from './watchlist-market-data';
import { WatchlistListOrder } from './watchlist-list-order';
import { WatchlistListStars } from './watchlist-list-stars';
import { WatchlistStockChanges } from './watchlist-stock-changes';
import { WatchlistSymbolDirectory } from './watchlist-symbol-directory';
import { rememberMarket } from '../../shared/state/market-memory';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { BuyStockDialogComponent } from './buy-stock-dialog.component';
import { EtfResearchLinksComponent } from '../etf/etf-research-links.component';
import { ResearchLinksComponent } from '../../shared/components/research-links/research-links.component';
import { BackdropClickDirective } from '../../shared/directives/backdrop-click.directive';

/** Default table order whenever a watchlist is opened: market capitalization, highest first. */
const DEFAULT_SORT_COLUMN: WatchlistColumnKey = 'marketCap';
const DEFAULT_SORT_DIRECTION: 'asc' | 'desc' = 'desc';

@Component({
  selector: 'app-watchlists',
  standalone: true,
  imports: [
    BackdropClickDirective,
    BuyStockDialogComponent,
    RouterLink,
    EtfResearchLinksComponent,
    ResearchLinksComponent,
    AddStocksDialogComponent,
    ColumnEditorComponent,
    ConfirmDialogComponent,
    CreateWatchlistDialogComponent,
    EtfAnalysisComponent,
    FavoriteBarComponent,
    FocusOnOpenDirective,
    MinimizeButtonComponent,
    ShellComponent,
    StockAnalysisComponent,
    WatchlistCsvActionsComponent,
    WatchlistDropdownComponent,
    WatchlistTableComponent,
  ],
  templateUrl: './watchlists.component.html',
})
export class WatchlistsComponent implements OnDestroy {
  readonly availableColumns = WATCHLIST_COLUMNS;
  private readonly watchlistsService = inject(WatchlistsService);
  private readonly route = inject(ActivatedRoute);
  private readonly directory = new WatchlistSymbolDirectory(inject(NseSymbolsService), inject(UsSymbolsService), (message) =>
    this.statusMessage.set(message),
  );
  /** The table's columns: the saved choice, the editor popup and saving a new choice. */
  private readonly columns = new WatchlistColumnsState(inject(WatchlistColumnPreferencesService), (message) =>
    this.statusMessage.set(message),
  );
  protected readonly visibleColumnKeys = this.columns.visibleKeys;
  protected readonly columnsEditorOpen = this.columns.editorOpen;
  protected readonly columnEditorMessage = this.columns.editorMessage;
  protected readonly isSavingColumns = this.columns.isSaving;
  /** The starred stocks of both markets. */
  private readonly favorites = new WatchlistFavoriteSymbols(this.watchlistsService, {
    market: () => this.selectedMarket,
    favoritesEmptied: () => {
      if (this.isFavoritesList()) {
        this.selectedWatchlistId.set(this.watchlists()[0]?.id ?? '');
      }
    },
    listedSymbols: () => new Set(this.watchlists().flatMap((list) => list.items.map((item) => item.symbol))),
    setStatus: (message) => this.statusMessage.set(message),
  });
  /** The selected list's market data, including the checks while the service refreshes it. */
  private readonly marketData = new WatchlistMarketData(
    {
      market: () => this.selectedMarket,
      items: () => this.selectedWatchlist().items,
      isLoadingLists: () => this.isLoadingWatchlists(),
      lists: () => this.watchlists(),
      setLists: (lists) => this.watchlists.set(lists),
      status: () => this.statusMessage(),
      setStatus: (message) => this.statusMessage.set(message),
    },
    inject(UsMarketService),
    inject(IndiaMarketService),
    inject(TapetideProfileService),
  );
  protected readonly isLoadingProfiles = this.marketData.isLoadingProfiles;
  /** Null until GET /api/india/tapetide/status answers; available=false while the backend has paused Tapetide. */
  readonly tapetideStatus = this.marketData.tapetideStatus;
  protected readonly watchlists = signal<WatchlistGroup[]>([]);
  private readonly page = {
    market: () => this.selectedMarket,
    lists: () => this.watchlists(),
    setLists: (lists: WatchlistGroup[]) => this.watchlists.set(lists),
    setStatus: (message: string) => this.statusMessage.set(message),
  };
  private readonly listOrder = new WatchlistListOrder(this.watchlistsService, this.page);
  private readonly listStars = new WatchlistListStars(this.watchlistsService, this.page);
  protected readonly favoriteUpdatesInFlight = this.listStars.inFlight;
  private readonly stockChanges = new WatchlistStockChanges(this.watchlistsService, {
    ...this.page,
    selected: () => this.selectedWatchlist(),
    isFavoritesList: () => this.isFavoritesList(),
    loadMarketData: () => this.loadMarketData(),
  });
  protected readonly addStocksDialogOpen = this.stockChanges.dialogOpen;
  protected readonly addStocksMessage = this.stockChanges.message;
  protected readonly isSavingStocks = this.stockChanges.isSaving;
  protected readonly deletingSymbols = this.stockChanges.deleting;
  protected readonly stockToRemove = this.stockChanges.toRemove;
  protected readonly canDeleteStocks = this.stockChanges.canDelete;
  selectedMarket: WatchlistMarket = 'US';
  protected readonly selectedWatchlistId = signal('');
  protected readonly watchlistDropdownOpen = signal(false);
  protected readonly descriptionDialogItem = signal<WatchlistItem | null>(null);
  private readonly featureFlags = inject(FeatureFlagsService);
  protected readonly buyItem = signal<WatchlistItem | null>(null);
  protected readonly buyNotice = signal('');
  /** The stock whose AI analysis popup is open; built once on open so the popup does not reload on a price refresh. */
  protected readonly aiDialogSubject = signal<StockSubject | null>(null);
  /** The ETF whose analysis popup is open; it shares the saved analyses of the ETFs page. */
  protected readonly etfDialogSubject = signal<{
    market: EtfMarket;
    symbol: string;
    name: string | null;
  } | null>(null);
  protected readonly exchanges = this.directory.exchanges;
  protected readonly addWatchlistDialogOpen = signal(false);
  private readonly additionsSubscription: Subscription;
  /** Every watchlist opens sorted by market cap, largest first (T → B → M); header clicks can change it. */
  protected readonly sortColumnKey = signal<WatchlistColumnKey | null>(DEFAULT_SORT_COLUMN);
  protected readonly sortDirection = signal<'asc' | 'desc'>(DEFAULT_SORT_DIRECTION);
  protected readonly statusMessage = signal('');
  protected readonly isLoadingWatchlists = signal(false);
  private watchlistRequestId = 0;
  readonly favoritesListId = FAVORITES_LIST_ID;

  constructor() {
    const additions = inject(WatchlistAdditionsService);
    this.additionsSubscription = additions.added$.subscribe((addition) => this.showAddition(addition));
    // Each route (/watchlists/us, /watchlists/india) fixes the market for its page.
    this.selectedMarket = this.route.snapshot.data['market'] === 'India' ? 'India' : 'US';
    rememberMarket('watchlists', this.selectedMarket);
    this.loadWatchlists(this.selectedMarket);
    this.directory.load(this.selectedMarket);
  }

  protected readonly isFavoritesList = computed(() => this.selectedWatchlistId() === FAVORITES_LIST_ID);

  protected readonly selectedWatchlist = computed<WatchlistGroup>(() => {
    if (this.isFavoritesList()) {
      return favoritesGroup(this.selectedMarket, this.watchlists(), this.favorites.byMarket()[this.selectedMarket]);
    }
    const lists = this.watchlists();
    return (
      lists.find((watchlist) => watchlist.id === this.selectedWatchlistId()) ??
      lists[0] ??
      emptyGroup(this.selectedMarket, this.isLoadingWatchlists())
    );
  });

  protected readonly favoriteWatchlists = computed(() => this.watchlists().filter((watchlist) => this.isFavoriteWatchlist(watchlist)));

  protected readonly favoriteSymbols = computed(() => this.favorites.byMarket()[this.selectedMarket]);

  protected readonly hasFavoriteSymbols = computed(() => this.favoriteSymbols().size > 0);

  protected readonly visibleColumns = computed(() =>
    this.visibleColumnKeys()
      .map((key) => this.availableColumns.find((column) => column.key === key))
      .filter((column): column is WatchlistColumn => column !== undefined),
  );

  /** Every item of the selected watchlist, in the current sort order; the table shows them all on one page. */
  protected readonly sortedItems = computed(() => {
    const favorites = this.favoriteSymbols();
    // Starred rows first, then the others; in both, ETFs come after the stocks. Each group keeps the column sort.
    const group = (item: WatchlistItem): number => (favorites.has(item.symbol) ? 0 : 2) + (this.isEtf(item) ? 1 : 0);
    const groups: WatchlistItem[][] = [[], [], [], []];
    for (const item of this.sortByColumn(this.selectedWatchlist().items)) {
      groups[group(item)].push(item);
    }
    return groups.flat();
  });

  /** An arrow function, so the table can call it. */
  readonly isEtf = (item: WatchlistItem): boolean => this.directory.isEtf(this.selectedMarket, item);

  private resetSortToMarketCap(): void {
    this.sortColumnKey.set(DEFAULT_SORT_COLUMN);
    this.sortDirection.set(DEFAULT_SORT_DIRECTION);
  }

  /** Header click cycles: ascending → descending → unsorted. */
  toggleSort(key: WatchlistColumnKey): void {
    if (this.sortColumnKey() !== key) {
      this.sortColumnKey.set(key);
      this.sortDirection.set('asc');
    } else if (this.sortDirection() === 'asc') {
      this.sortDirection.set('desc');
    } else {
      this.sortColumnKey.set(null);
    }
  }

  showWatchlistOrder(ids: string[]): void {
    this.listOrder.show(ids);
  }

  showFavoriteOrder(favoriteIds: string[]): void {
    this.listOrder.showFavorites(favoriteIds);
  }

  saveWatchlistOrder(): void {
    this.listOrder.save();
  }

  selectWatchlist(id: string): void {
    this.selectedWatchlistId.set(id);
    this.resetSortToMarketCap();
    this.watchlistDropdownOpen.set(false);
    this.statusMessage.set('');
    this.loadMarketData();
  }

  selectFavoriteWatchlist(id: string): void {
    this.selectedWatchlistId.set(id);
    this.resetSortToMarketCap();
    this.statusMessage.set('');
    this.loadMarketData();
  }

  isFavoriteWatchlist(watchlist: WatchlistGroup): boolean {
    return watchlist.isFavorite === true;
  }

  toggleFavoriteWatchlist(watchlist: WatchlistGroup): void {
    this.listStars.toggle(watchlist);
  }

  openAddStocksDialog(): void {
    this.stockChanges.openDialog();
  }

  closeAddStocksDialog(): void {
    this.stockChanges.closeDialog();
  }

  openAddWatchlistDialog(): void {
    this.watchlistDropdownOpen.set(false);
    this.addWatchlistDialogOpen.set(true);
  }

  closeAddWatchlistDialog(): void {
    this.addWatchlistDialogOpen.set(false);
  }

  protected readonly watchlistNames = computed(() => this.watchlists().map((watchlist) => watchlist.name));

  createWatchlist(name: string): void {
    const newWatchlist = sessionGroup(name, this.selectedMarket);
    this.watchlists.set([...this.watchlists(), newWatchlist]);
    this.selectedWatchlistId.set(newWatchlist.id);
    this.addWatchlistDialogOpen.set(false);
    this.statusMessage.set(`${name} added in this session. This backend currently only supports loading and importing watchlists.`);
  }

  saveStagedStocks(stagedStocks: WatchlistItem[]): void {
    this.stockChanges.add(stagedStocks);
  }

  toggleFavoriteSymbol(item: WatchlistItem): void {
    this.favorites.toggle(item.symbol);
  }

  removeStock(item: WatchlistItem): void {
    this.stockChanges.askRemove(item);
  }

  cancelRemoveStock(): void {
    this.stockChanges.cancelRemove();
  }

  confirmRemoveStock(): void {
    this.stockChanges.confirmRemove();
  }

  /** The B button adds to the portfolio, so it needs that page and market. */
  protected get canBuy(): boolean {
    return this.featureFlags.isEnabled('portfolio') && this.featureFlags.allowsMarket('portfolio', this.selectedMarket);
  }

  protected onBought(message: string): void {
    this.buyItem.set(null);
    this.buyNotice.set(message);
  }

  openDescriptionDialog(item: WatchlistItem): void {
    if (item.profileData?.['description']) {
      this.descriptionDialogItem.set(item);
    }
  }

  closeDescriptionDialog(): void {
    this.descriptionDialogItem.set(null);
  }

  openAiDialog(item: WatchlistItem): void {
    const market = this.selectedMarket;
    if (this.isEtf(item)) {
      const { symbol, name } = analysisSubject(market, item);
      this.etfDialogSubject.set({ market, symbol, name });
      return;
    }
    const holding = this.watchlists().filter((list) => list.items.some((held) => held.symbol === item.symbol));
    this.aiDialogSubject.set(
      analysisSubject(
        market,
        item,
        holding.map((list) => list.name),
      ),
    );
  }

  closeAiDialog(): void {
    this.aiDialogSubject.set(null);
    this.etfDialogSubject.set(null);
  }

  openColumnEditor(): void {
    this.columns.openEditor();
  }

  saveColumnPreferences(columnKeys: WatchlistColumnKey[]): void {
    this.columns.save(columnKeys);
  }

  cancelColumnEditor(): void {
    this.columns.cancelEditor();
  }

  private loadMarketData(): void {
    this.marketData.load();
  }

  private sortByColumn(items: WatchlistItem[]): WatchlistItem[] {
    const key = this.sortColumnKey();
    return key ? sortRows(items, (item) => columnValue(item, key), this.sortDirection()) : items;
  }

  ngOnDestroy(): void {
    this.listOrder.destroy();
    this.marketData.destroy();
    this.additionsSubscription.unsubscribe();
  }

  /** A save from the + in an AI analysis popup: the row appears in its list without reloading the page. */
  private showAddition({ market, watchlistId, item }: WatchlistAddition): void {
    if (market !== this.selectedMarket) {
      return;
    }
    const id = String(watchlistId);
    this.watchlists.set(withItemsAdded(this.watchlists(), id, [{ symbol: item.symbol, name: item.name }]));
    if (this.selectedWatchlistId() === id || this.selectedWatchlistId() === FAVORITES_LIST_ID) {
      this.loadMarketData();
    }
  }

  /** Header note naming where the page's data comes from. */
  get marketDataNote(): string {
    return marketDataNote(this.selectedMarket, this.tapetideStatus()?.available);
  }

  /** Shown on the India page while the backend has paused Tapetide. */
  get tapetidePauseNotice(): string {
    const status = this.tapetideStatus();
    if (this.selectedMarket !== 'India' || !status || status.available) {
      return '';
    }
    const until = timestamp(status.pausedUntil);
    return tapetidePauseMessage(until === undefined ? undefined : formatIndiaDate(until));
  }

  /** Reads the lists again, keeping the import's summary on screen. */
  reloadAfterImport(): void {
    this.loadWatchlists(this.selectedMarket, true);
  }

  /** Loads every watchlist of the market (all API pages) together with the saved table columns. */
  private loadWatchlists(market: WatchlistMarket, preserveStatusMessage = false): void {
    const requestId = ++this.watchlistRequestId;
    this.isLoadingWatchlists.set(true);
    this.watchlists.set([]);
    this.selectedWatchlistId.set('');
    if (!preserveStatusMessage) {
      this.statusMessage.set('');
    }

    // The table is drawn only after both arrive, so rows always appear with the saved columns and order.
    const columnsRequestId = this.columns.beginLoad();
    forkJoin({
      watchlists: this.watchlistsService.getWatchlists(market),
      columnKeys: this.columns.fetch(),
    }).subscribe({
      next: ({ watchlists: response, columnKeys }) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        if (this.columns.isCurrent(columnsRequestId)) {
          this.visibleColumnKeys.set(columnKeys);
        }
        this.applyWatchlists(response, market);
      },
      error: (error: unknown) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        this.watchlists.set([]);
        this.selectedWatchlistId.set('');
        this.isLoadingWatchlists.set(false);
        console.error('[Watchlists] Failed to load watchlists', error);
        this.statusMessage.set(loadWatchlistsErrorMessage(error));
      },
    });
  }

  private applyWatchlists(response: ApiWatchlist[], market: WatchlistMarket): void {
    const watchlists = response.map(toWatchlistGroup);
    this.favorites.load(market, response);
    // Keep the server's order (favorites first, then the rest).
    this.watchlists.set(watchlists);
    this.listOrder.loaded(watchlists.map((watchlist) => watchlist.id));
    this.favorites.saveStored(market);
    // USA preselects the hardcoded default (TOP) wherever it sits in the list; otherwise the first watchlist.
    const defaultWatchlist = market === 'US' ? this.watchlists().find((watchlist) => isDefaultWatchlist(watchlist)) : undefined;
    this.selectedWatchlistId.set((defaultWatchlist ?? this.watchlists()[0])?.id ?? '');
    this.resetSortToMarketCap();
    this.isLoadingWatchlists.set(false);
    this.loadMarketData();
  }
}
