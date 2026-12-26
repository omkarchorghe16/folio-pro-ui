import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { StockSubject } from '../../core/watchlists/stock-analysis.models';
import { analysisSubject } from './analysis-subject';
import { isEtf, usListings } from './etf-symbols';
import {
  FAVORITES_LIST_ID,
  emptyGroup,
  favoritesGroup,
  isSavedListId,
  sessionGroup,
  toWatchlistGroup,
  withFavorite,
  withItemsAdded,
  withoutItem,
} from './watchlist-lists';
import {
  favoriteWatchlistErrorMessage,
  loadWatchlistsErrorMessage,
  marketDataNote,
  removeStockErrorMessage,
  tapetidePauseMessage,
} from './watchlist-messages';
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
import { arrangeLike, reorderWithin } from '../../shared/utils/list-order';
import { AddStocksDialogComponent } from './add-stocks-dialog/add-stocks-dialog.component';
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
import { saveStocksErrorMessage } from '../../core/watchlists/save-stocks-error';
import { WatchlistTableComponent } from './watchlist-table/watchlist-table.component';
import { WatchlistColumnsState } from './watchlist-columns-state';
import { WatchlistFavoriteSymbols } from './watchlist-favorite-symbols';
import { WatchlistMarketData } from './watchlist-market-data';
import { withMember } from './with-member';
import { currentUserId } from '../../core/auth/current-user';
import { rememberMarket } from '../../shared/state/market-memory';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { BuyStockDialogComponent } from './buy-stock-dialog.component';
import { EtfResearchLinksComponent } from '../etf/etf-research-links.component';
import { ResearchLinksComponent } from '../../shared/components/research-links/research-links.component';

/** Default table order whenever a watchlist is opened: market capitalization, highest first. */
const DEFAULT_SORT_COLUMN: WatchlistColumnKey = 'marketCap';
const DEFAULT_SORT_DIRECTION: 'asc' | 'desc' = 'desc';

@Component({
  selector: 'app-watchlists',
  standalone: true,
  imports: [
    BuyStockDialogComponent,
    RouterLink,
    EtfResearchLinksComponent,
    ResearchLinksComponent,
    AddStocksDialogComponent,
    ColumnEditorComponent,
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
  private readonly nseSymbolsService = inject(NseSymbolsService);
  private readonly usSymbolsService = inject(UsSymbolsService);
  private readonly route = inject(ActivatedRoute);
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
  /** Watchlist IDs with a favorite PATCH in flight, so a double click cannot send conflicting updates. */
  protected readonly favoriteUpdatesInFlight = signal<ReadonlySet<string>>(new Set());
  /** The ids in the order the backend has saved (or listed) them; the dropdown goes back to it when saving fails. */
  private savedWatchlistOrder: string[] = [];
  private watchlistOrderSubscription?: Subscription;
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
  protected readonly addStocksDialogOpen = signal(false);
  protected readonly addStocksMessage = signal('');
  protected readonly isSavingStocks = signal(false);
  /** India stocks with a delete request in flight, so a double click cannot send two deletes. */
  protected readonly deletingSymbols = signal<ReadonlySet<string>>(new Set());
  /** India: bare NSE symbols of every listed ETF, loaded once from folio-market-feed-svc. */
  private readonly indiaEtfSymbols = signal(new Set<string>());
  /** US ETF tickers from the Nasdaq Trader directory, with '.' and '-' class separators both stored. */
  private readonly usEtfSymbols = signal(new Set<string>());
  /** Listing exchange by US ticker, from the same directory; the research links need it. */
  protected readonly usExchanges = signal<ReadonlyMap<string, string>>(new Map());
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
    if (this.selectedMarket === 'India') {
      this.loadIndiaEtfSymbols();
    } else {
      this.loadUsSymbols();
    }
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
    const sorted = this.sortByColumn(this.selectedWatchlist().items);
    // ETFs always come after the stocks, each group keeping the column sort.
    return [...sorted.filter((item) => !this.isEtf(item)), ...sorted.filter((item) => this.isEtf(item))];
  });

  /** An arrow function, so the table can call it. */
  readonly isEtf = (item: WatchlistItem): boolean =>
    isEtf(this.selectedMarket, item, {
      india: this.indiaEtfSymbols(),
      us: this.usEtfSymbols(),
    });

  private loadIndiaEtfSymbols(): void {
    this.nseSymbolsService.listEtfs().subscribe({
      next: (etfs) => {
        this.indiaEtfSymbols.set(new Set(etfs.map((etf) => etf.symbol.toUpperCase())));
      },
      error: (error: unknown) => {
        console.error('[NSE] Could not load the ETF list; ETF rows are detected from ticker names only', error);
        this.statusMessage.set('Could not load the NSE ETF list, so some ETF rows may not be marked or moved to the bottom.');
      },
    });
  }

  private loadUsSymbols(): void {
    this.usSymbolsService.listAll().subscribe({
      next: (symbols) => {
        const listings = usListings(symbols);
        this.usEtfSymbols.set(listings.etfs);
        this.usExchanges.set(listings.exchanges);
      },
      error: (error: unknown) => {
        console.error('[US symbols] Could not load the symbol list; ETF rows are detected from company profiles only', error);
        this.statusMessage.set(
          'Could not load the US symbol list, so some ETF rows may not be marked and some research links may not open.',
        );
      },
    });
  }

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

  /** Shows the lists in the order of these ids, as the dropdown moves them. */
  showWatchlistOrder(ids: string[]): void {
    this.watchlists.set(arrangeLike(this.watchlists(), ids, (watchlist) => watchlist.id));
  }

  /** Favorites dragged among themselves keep the places they have in the whole list, so other lists stay put. */
  showFavoriteOrder(favoriteIds: string[]): void {
    this.showWatchlistOrder(
      reorderWithin(
        this.watchlists().map((watchlist) => watchlist.id),
        favoriteIds,
      ),
    );
  }

  /** Saves the order shown; the latest order wins. If saving fails, the dropdown goes back to the saved order. */
  saveWatchlistOrder(): void {
    this.watchlistOrderSubscription?.unsubscribe();
    const ids = this.watchlists().map((watchlist) => watchlist.id);
    this.watchlistOrderSubscription = this.watchlistsService.saveWatchlistOrder(this.selectedMarket, ids, currentUserId()).subscribe({
      next: () => {
        this.savedWatchlistOrder = ids;
      },
      error: (error: unknown) => {
        console.error('[Watchlists] Failed to save the watchlist order', error);
        this.watchlists.set(arrangeLike(this.watchlists(), this.savedWatchlistOrder, (watchlist) => watchlist.id));
        this.statusMessage.set('The new watchlist order could not be saved.');
      },
    });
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

  /**
   * Star click: saves the new value with PATCH /api/v1/watchlists/{id}/favorite (USA and India).
   * The star flips immediately and is reverted if the request fails.
   */
  toggleFavoriteWatchlist(watchlist: WatchlistGroup): void {
    if (!watchlist.id || this.favoriteUpdatesInFlight().has(watchlist.id)) {
      return;
    }
    const isFavorite = !this.isFavoriteWatchlist(watchlist);
    this.favoriteUpdatesInFlight.update((ids) => withMember(ids, watchlist.id, true));
    this.setWatchlistFavoriteLocally(watchlist.id, isFavorite);
    this.watchlistsService.setFavorite(watchlist.id, isFavorite, currentUserId()).subscribe({
      next: (saved) => {
        this.favoriteUpdatesInFlight.update((ids) => withMember(ids, watchlist.id, false));
        this.setWatchlistFavoriteLocally(watchlist.id, saved.isFavorite === true);
        this.statusMessage.set(saved.isFavorite ? `${watchlist.name} added to favorites.` : `${watchlist.name} removed from favorites.`);
      },
      error: (error: unknown) => {
        this.favoriteUpdatesInFlight.update((ids) => withMember(ids, watchlist.id, false));
        this.setWatchlistFavoriteLocally(watchlist.id, !isFavorite);
        console.error('[Watchlists] Failed to update favorite', error);
        this.statusMessage.set(favoriteWatchlistErrorMessage(error, watchlist.name));
      },
    });
  }

  private setWatchlistFavoriteLocally(watchlistId: string, isFavorite: boolean): void {
    // The row keeps its place: the dropdown must not jump under the pointer, and the user's own order wins.
    this.watchlists.set(withFavorite(this.watchlists(), watchlistId, isFavorite));
  }

  openAddStocksDialog(): void {
    if (this.isFavoritesList()) {
      this.statusMessage.set('Select a watchlist before adding stocks.');
      return;
    }
    this.addStocksMessage.set('');
    this.addStocksDialogOpen.set(true);
  }

  closeAddStocksDialog(): void {
    if (this.isSavingStocks()) {
      return;
    }
    this.addStocksDialogOpen.set(false);
    this.addStocksMessage.set('');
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
    if (this.isFavoritesList() || stagedStocks.length === 0 || this.isSavingStocks()) {
      return;
    }
    this.saveStagedStocksToServer(stagedStocks);
  }

  /**
   * Saves the pending stocks to the selected watchlist in the database (all or none), then adds the saved rows
   * to the table and loads their market data. On failure the dialog stays open.
   */
  private saveStagedStocksToServer(stagedStocks: WatchlistItem[]): void {
    const watchlist = this.selectedWatchlist();
    if (!isSavedListId(watchlist.id)) {
      this.addStocksMessage.set('This watchlist exists only in this session, so stocks cannot be saved to it.');
      return;
    }
    // The name column holds 160 characters; a few US security names are longer.
    const items = stagedStocks.map((stock) => ({
      symbol: stock.symbol,
      name: stock.name.slice(0, 160),
    }));
    const market = this.selectedMarket;
    this.isSavingStocks.set(true);
    this.addStocksMessage.set('');
    this.watchlistsService.addItems(market, watchlist.id, items, currentUserId()).subscribe({
      next: (saved) => {
        this.isSavingStocks.set(false);
        this.watchlists.update((lists) =>
          withItemsAdded(
            lists,
            watchlist.id,
            saved.map((item) => ({ symbol: item.symbol, name: item.name })),
          ),
        );
        this.addStocksDialogOpen.set(false);
        this.statusMessage.set(`${saved.length} ${saved.length === 1 ? 'stock' : 'stocks'} saved to ${watchlist.name}.`);
        this.loadMarketData();
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to save stocks to ${market} watchlist ${watchlist.id}`, error);
        this.isSavingStocks.set(false);
        this.addStocksMessage.set(saveStocksErrorMessage(error));
      },
    });
  }

  toggleFavoriteSymbol(item: WatchlistItem): void {
    this.favorites.toggle(item.symbol);
  }

  /** Delete is offered only on saved watchlists (not Favorites, which mixes lists, nor session-only lists). */
  protected readonly canDeleteStocks = computed(() => !this.isFavoritesList() && isSavedListId(this.selectedWatchlist().id));

  /** Asks for confirmation, deletes the stock from the selected watchlist in the database, then from the table. */
  removeStock(item: WatchlistItem): void {
    const watchlist = this.selectedWatchlist();
    if (
      !this.canDeleteStocks() ||
      this.deletingSymbols().has(item.symbol) ||
      !window.confirm(`Remove ${item.symbol} from ${watchlist.name}?`)
    ) {
      return;
    }
    this.deletingSymbols.update((symbols) => withMember(symbols, item.symbol, true));
    const market = this.selectedMarket;
    this.watchlistsService.removeItem(market, watchlist.id, item.symbol, currentUserId()).subscribe({
      next: () => {
        this.deletingSymbols.update((symbols) => withMember(symbols, item.symbol, false));
        this.dropItemFromWatchlist(watchlist.id, item.symbol);
        this.statusMessage.set(`${item.symbol} removed from ${watchlist.name}.`);
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to remove ${item.symbol} from ${market} watchlist ${watchlist.id}`, error);
        this.deletingSymbols.update((symbols) => withMember(symbols, item.symbol, false));
        if (error instanceof HttpErrorResponse && error.status === 404) {
          // Already gone on the server (e.g. deleted in another tab): match the table to the database.
          this.dropItemFromWatchlist(watchlist.id, item.symbol);
          this.statusMessage.set(`${item.symbol} was no longer in ${watchlist.name}; the table has been updated.`);
          return;
        }
        this.statusMessage.set(removeStockErrorMessage(error, item.symbol, watchlist.name));
      },
    });
  }

  private dropItemFromWatchlist(watchlistId: string, symbol: string): void {
    this.watchlists.set(withoutItem(this.watchlists(), watchlistId, symbol));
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
    this.aiDialogSubject.set(analysisSubject(market, item));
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
    this.watchlistOrderSubscription?.unsubscribe();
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
    this.savedWatchlistOrder = watchlists.map((watchlist) => watchlist.id);
    this.favorites.saveStored(market);
    // USA preselects the hardcoded default (TOP) wherever it sits in the list; otherwise the first watchlist.
    const defaultWatchlist = market === 'US' ? this.watchlists().find((watchlist) => isDefaultWatchlist(watchlist)) : undefined;
    this.selectedWatchlistId.set((defaultWatchlist ?? this.watchlists()[0])?.id ?? '');
    this.resetSortToMarketCap();
    this.isLoadingWatchlists.set(false);
    this.loadMarketData();
  }
}
