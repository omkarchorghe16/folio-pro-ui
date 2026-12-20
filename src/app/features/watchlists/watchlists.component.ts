import { HttpErrorResponse } from "@angular/common/http";
import { ChangeDetectionStrategy, Component, OnDestroy } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import {
  Observable,
  Subscription,
  catchError,
  concatMap,
  forkJoin,
  from,
  map,
  of,
} from "rxjs";
import { StockSubject } from "../../core/watchlists/stock-analysis.models";
import { analysisSubject } from "./analysis-subject";
import { DEFAULT_COLUMN_KEYS, columnKeysFromResponse } from "./column-keys";
import { isEtf, usListings } from "./etf-symbols";
import {
  FAVORITES_LIST_ID,
  emptyGroup,
  favoriteSymbolsOf,
  favoritesGroup,
  isSavedListId,
  sessionGroup,
  toWatchlistGroup,
  withFavorite,
  withItemsAdded,
  withMarketRows,
  withoutItem,
} from "./watchlist-lists";
import {
  favoriteWatchlistErrorMessage,
  loadWatchlistsErrorMessage,
  marketDataNote,
  removeStockErrorMessage,
  saveColumnsErrorMessage,
  tapetidePauseMessage,
} from "./watchlist-messages";
import {
  WatchlistGroup,
  WatchlistItem,
  WatchlistMarket,
} from "../../core/portfolio/wealth.models";
import { IndiaMarketService } from "../../core/market/india-market.service";
import { MarketResponse } from "../../core/market/market-polling";
import { NseSymbolsService } from "../../core/market/nse-symbols.service";
import {
  TapetideProfileService,
  TapetideStatus,
} from "../../core/market/tapetide-profile.service";
import { UsMarketService } from "../../core/market/us-market.service";
import { UsSymbolsService } from "../../core/market/us-symbols.service";
import { WatchlistColumnPreferencesService } from "../../core/watchlists/watchlist-column-preferences.service";
import {
  WatchlistAddition,
  WatchlistAdditionsService,
} from "../../core/watchlists/watchlist-additions.service";
import {
  ApiWatchlist,
  WatchlistsService,
} from "../../core/watchlists/watchlists.service";
import { ShellComponent } from "../../shared/components/shell/shell.component";
import { arrangeLike, reorderWithin } from "../../shared/utils/list-order";
import { AddStocksDialogComponent } from "./add-stocks-dialog/add-stocks-dialog.component";
import { ColumnEditorComponent } from "./column-editor/column-editor.component";
import { columnValue } from "./column-values";
import { CreateWatchlistDialogComponent } from "./create-watchlist-dialog/create-watchlist-dialog.component";
import { isDefaultWatchlist } from "./default-watchlist";
import {
  applyIndiaMarketRow,
  indiaMarketErrorMessage,
  indiaSymbols,
} from "./market-data/india-market-data";
import { formatIndiaDate, timestamp } from "./market-data/profile-values";
import { indiaApiSymbol } from "../../shared/utils/india-symbol";
import {
  applyUsMarketRow,
  usMarketErrorMessage,
  usSymbols,
} from "./market-data/us-market-data";
import { EtfMarket } from "../../core/etf/etf.models";
import { EtfAnalysisComponent } from "../etf/etf-analysis.component";
import { StockAnalysisComponent } from "./stock-analysis/stock-analysis.component";
import { clearStoredFavorites, readStoredFavorites } from "./stored-favorites";
import { sortRows } from "./table-sorting";
import {
  WATCHLIST_COLUMNS,
  WatchlistColumn,
  WatchlistColumnKey,
} from "./watchlist-columns";
import { WatchlistCsvActionsComponent } from "./watchlist-csv-actions/watchlist-csv-actions.component";
import { FavoriteBarComponent } from "../../shared/components/favorite-bar/favorite-bar.component";
import { WatchlistDropdownComponent } from "./watchlist-dropdown/watchlist-dropdown.component";
import { saveStocksErrorMessage } from "../../core/watchlists/save-stocks-error";
import { WatchlistTableComponent } from "./watchlist-table/watchlist-table.component";
import { currentUserId } from "../../core/auth/current-user";
import { rememberMarket } from "../../shared/state/market-memory";

/** Default table order whenever a watchlist is opened: market capitalization, highest first. */
const DEFAULT_SORT_COLUMN: WatchlistColumnKey = "marketCap";
const DEFAULT_SORT_DIRECTION: "asc" | "desc" = "desc";

@Component({
  selector: "app-watchlists",
  standalone: true,
  // Angular 22 defaults components to OnPush. This component updates plain fields from HTTP callbacks
  // (watchlists, selection, profile data), so it must be checked eagerly or the view only refreshes on a click.
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AddStocksDialogComponent,
    ColumnEditorComponent,
    CreateWatchlistDialogComponent,
    EtfAnalysisComponent,
    FavoriteBarComponent,
    ShellComponent,
    StockAnalysisComponent,
    WatchlistCsvActionsComponent,
    WatchlistDropdownComponent,
    WatchlistTableComponent,
  ],
  templateUrl: "./watchlists.component.html",
})
export class WatchlistsComponent implements OnDestroy {
  readonly availableColumns = WATCHLIST_COLUMNS;
  /** Columns shown in the table, in order. Always taken from the user's saved preferences (or the defaults). */
  visibleColumnKeys: WatchlistColumnKey[] = [...DEFAULT_COLUMN_KEYS];
  watchlists: WatchlistGroup[] = [];
  /** Watchlist IDs with a favorite PATCH in flight, so a double click cannot send conflicting updates. */
  readonly favoriteUpdatesInFlight = new Set<string>();
  /** The ids in the order the backend has saved (or listed) them; the dropdown goes back to it when saving fails. */
  private savedWatchlistOrder: string[] = [];
  private watchlistOrderSubscription?: Subscription;
  private favoriteSymbolsByMarket: Record<WatchlistMarket, Set<string>> = {
    US: new Set(),
    India: new Set(),
  };
  /** Stocks with a favorite request in flight, so a double click cannot send conflicting updates. */
  private readonly favoriteSymbolsInFlight = new Set<string>();
  selectedMarket: WatchlistMarket = "US";
  selectedWatchlistId = "";
  watchlistDropdownOpen = false;
  columnsEditorOpen = false;
  descriptionDialogItem: WatchlistItem | null = null;
  /** The stock whose AI analysis popup is open; built once on open so the popup does not reload on a price refresh. */
  aiDialogSubject: StockSubject | null = null;
  /** The ETF whose analysis popup is open; it shares the saved analyses of the ETFs page. */
  etfDialogSubject: {
    market: EtfMarket;
    symbol: string;
    name: string | null;
  } | null = null;
  addStocksDialogOpen = false;
  addStocksMessage = "";
  isSavingStocks = false;
  /** India stocks with a delete request in flight, so a double click cannot send two deletes. */
  readonly deletingSymbols = new Set<string>();
  /** India: bare NSE symbols of every listed ETF, loaded once from folio-market-feed-svc. */
  private indiaEtfSymbols = new Set<string>();
  /** US ETF tickers from the Nasdaq Trader directory, with '.' and '-' class separators both stored. */
  private usEtfSymbols = new Set<string>();
  /** Listing exchange by US ticker, from the same directory; the research links need it. */
  usExchanges: ReadonlyMap<string, string> = new Map();
  addWatchlistDialogOpen = false;
  columnEditorMessage = "";
  isSavingColumns = false;
  /** The selected list's market data, including the checks while the service refreshes it. */
  private marketSubscription?: Subscription;
  private tapetideStatusSubscription?: Subscription;
  private readonly additionsSubscription: Subscription;
  /** The last progress note about market data, so it can be replaced or cleared without touching other messages. */
  private marketNote = "";
  /** Null until GET /api/india/tapetide/status answers; available=false while the backend has paused Tapetide. */
  tapetideStatus: TapetideStatus | null = null;
  /** Every watchlist opens sorted by market cap, largest first (T → B → M); header clicks can change it. */
  sortColumnKey: WatchlistColumnKey | null = DEFAULT_SORT_COLUMN;
  sortDirection: "asc" | "desc" = DEFAULT_SORT_DIRECTION;
  /** Only the newest column-preferences request may update the table, so a slow older response cannot win. */
  private columnPreferencesRequestId = 0;
  statusMessage = "";
  isLoadingProfiles = false;
  isLoadingWatchlists = false;
  private watchlistRequestId = 0;
  readonly favoritesListId = FAVORITES_LIST_ID;

  constructor(
    route: ActivatedRoute,
    private readonly watchlistsService: WatchlistsService,
    private readonly usMarketService: UsMarketService,
    private readonly indiaMarketService: IndiaMarketService,
    private readonly tapetideProfileService: TapetideProfileService,
    private readonly nseSymbolsService: NseSymbolsService,
    private readonly usSymbolsService: UsSymbolsService,
    private readonly columnPreferencesService: WatchlistColumnPreferencesService,
    additions: WatchlistAdditionsService,
  ) {
    this.additionsSubscription = additions.added$.subscribe((addition) =>
      this.showAddition(addition),
    );
    // Each route (/watchlists/us, /watchlists/india) fixes the market for its page.
    this.selectedMarket =
      route.snapshot.data["market"] === "India" ? "India" : "US";
    rememberMarket("watchlists", this.selectedMarket);
    this.loadWatchlists(this.selectedMarket);
    if (this.selectedMarket === "India") {
      this.loadIndiaEtfSymbols();
    } else {
      this.loadUsSymbols();
    }
  }

  get selectedWatchlist(): WatchlistGroup {
    if (this.isFavoritesList) {
      return favoritesGroup(
        this.selectedMarket,
        this.watchlists,
        this.favoriteSymbolsByMarket[this.selectedMarket],
      );
    }
    return (
      this.watchlists.find(
        (watchlist) => watchlist.id === this.selectedWatchlistId,
      ) ??
      this.watchlists[0] ??
      emptyGroup(this.selectedMarket, this.isLoadingWatchlists)
    );
  }

  get favoriteWatchlists(): WatchlistGroup[] {
    return this.watchlists.filter((watchlist) =>
      this.isFavoriteWatchlist(watchlist),
    );
  }

  get favoriteSymbols(): ReadonlySet<string> {
    return this.favoriteSymbolsByMarket[this.selectedMarket];
  }

  get hasFavoriteSymbols(): boolean {
    return this.favoriteSymbolsByMarket[this.selectedMarket].size > 0;
  }

  get isFavoritesList(): boolean {
    return this.selectedWatchlistId === FAVORITES_LIST_ID;
  }

  get visibleColumns(): WatchlistColumn[] {
    return this.visibleColumnKeys
      .map((key) => this.availableColumns.find((column) => column.key === key))
      .filter((column): column is WatchlistColumn => column !== undefined);
  }

  /** Every item of the selected watchlist, in the current sort order; the table shows them all on one page. */
  get sortedItems(): WatchlistItem[] {
    const sorted = this.sortByColumn(this.selectedWatchlist.items);
    // ETFs always come after the stocks, each group keeping the column sort.
    return [
      ...sorted.filter((item) => !this.isEtf(item)),
      ...sorted.filter((item) => this.isEtf(item)),
    ];
  }

  /** An arrow function, so the table can call it. */
  readonly isEtf = (item: WatchlistItem): boolean =>
    isEtf(this.selectedMarket, item, {
      india: this.indiaEtfSymbols,
      us: this.usEtfSymbols,
    });

  private loadIndiaEtfSymbols(): void {
    this.nseSymbolsService.listEtfs().subscribe({
      next: (etfs) => {
        this.indiaEtfSymbols = new Set(
          etfs.map((etf) => etf.symbol.toUpperCase()),
        );
      },
      error: (error: unknown) => {
        console.error(
          "[NSE] Could not load the ETF list; ETF rows are detected from ticker names only",
          error,
        );
        this.statusMessage =
          "Could not load the NSE ETF list, so some ETF rows may not be marked or moved to the bottom.";
      },
    });
  }

  private loadUsSymbols(): void {
    this.usSymbolsService.listAll().subscribe({
      next: (symbols) => {
        const listings = usListings(symbols);
        this.usEtfSymbols = listings.etfs;
        this.usExchanges = listings.exchanges;
      },
      error: (error: unknown) => {
        console.error(
          "[US symbols] Could not load the symbol list; ETF rows are detected from company profiles only",
          error,
        );
        this.statusMessage =
          "Could not load the US symbol list, so some ETF rows may not be marked and some research links may not open.";
      },
    });
  }

  private resetSortToMarketCap(): void {
    this.sortColumnKey = DEFAULT_SORT_COLUMN;
    this.sortDirection = DEFAULT_SORT_DIRECTION;
  }

  /** Header click cycles: ascending → descending → unsorted. */
  toggleSort(key: WatchlistColumnKey): void {
    if (this.sortColumnKey !== key) {
      this.sortColumnKey = key;
      this.sortDirection = "asc";
    } else if (this.sortDirection === "asc") {
      this.sortDirection = "desc";
    } else {
      this.sortColumnKey = null;
    }
  }

  /** Shows the lists in the order of these ids, as the dropdown moves them. */
  showWatchlistOrder(ids: string[]): void {
    this.watchlists = arrangeLike(
      this.watchlists,
      ids,
      (watchlist) => watchlist.id,
    );
  }

  /** Favorites dragged among themselves keep the places they have in the whole list, so other lists stay put. */
  showFavoriteOrder(favoriteIds: string[]): void {
    this.showWatchlistOrder(
      reorderWithin(
        this.watchlists.map((watchlist) => watchlist.id),
        favoriteIds,
      ),
    );
  }

  /** Saves the order shown; the latest order wins. If saving fails, the dropdown goes back to the saved order. */
  saveWatchlistOrder(): void {
    this.watchlistOrderSubscription?.unsubscribe();
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    this.watchlistOrderSubscription = this.watchlistsService
      .saveWatchlistOrder(this.selectedMarket, ids, currentUserId())
      .subscribe({
        next: () => {
          this.savedWatchlistOrder = ids;
        },
        error: (error: unknown) => {
          console.error(
            "[Watchlists] Failed to save the watchlist order",
            error,
          );
          this.watchlists = arrangeLike(
            this.watchlists,
            this.savedWatchlistOrder,
            (watchlist) => watchlist.id,
          );
          this.statusMessage = "The new watchlist order could not be saved.";
        },
      });
  }

  selectWatchlist(id: string): void {
    this.selectedWatchlistId = id;
    this.resetSortToMarketCap();
    this.watchlistDropdownOpen = false;
    this.statusMessage = "";
    this.loadMarketData();
  }

  selectFavoriteWatchlist(id: string): void {
    this.selectedWatchlistId = id;
    this.resetSortToMarketCap();
    this.statusMessage = "";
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
    if (!watchlist.id || this.favoriteUpdatesInFlight.has(watchlist.id)) {
      return;
    }
    const isFavorite = !this.isFavoriteWatchlist(watchlist);
    this.favoriteUpdatesInFlight.add(watchlist.id);
    this.setWatchlistFavoriteLocally(watchlist.id, isFavorite);
    this.watchlistsService
      .setFavorite(watchlist.id, isFavorite, currentUserId())
      .subscribe({
        next: (saved) => {
          this.favoriteUpdatesInFlight.delete(watchlist.id);
          this.setWatchlistFavoriteLocally(
            watchlist.id,
            saved.isFavorite === true,
          );
          this.statusMessage = saved.isFavorite
            ? `${watchlist.name} added to favorites.`
            : `${watchlist.name} removed from favorites.`;
        },
        error: (error: unknown) => {
          this.favoriteUpdatesInFlight.delete(watchlist.id);
          this.setWatchlistFavoriteLocally(watchlist.id, !isFavorite);
          console.error("[Watchlists] Failed to update favorite", error);
          this.statusMessage = favoriteWatchlistErrorMessage(
            error,
            watchlist.name,
          );
        },
      });
  }

  private setWatchlistFavoriteLocally(
    watchlistId: string,
    isFavorite: boolean,
  ): void {
    // The row keeps its place: the dropdown must not jump under the pointer, and the user's own order wins.
    this.watchlists = withFavorite(this.watchlists, watchlistId, isFavorite);
  }

  openAddStocksDialog(): void {
    if (this.isFavoritesList) {
      this.statusMessage = "Select a watchlist before adding stocks.";
      return;
    }
    this.addStocksMessage = "";
    this.addStocksDialogOpen = true;
  }

  closeAddStocksDialog(): void {
    if (this.isSavingStocks) {
      return;
    }
    this.addStocksDialogOpen = false;
    this.addStocksMessage = "";
  }

  openAddWatchlistDialog(): void {
    this.watchlistDropdownOpen = false;
    this.addWatchlistDialogOpen = true;
  }

  closeAddWatchlistDialog(): void {
    this.addWatchlistDialogOpen = false;
  }

  get watchlistNames(): string[] {
    return this.watchlists.map((watchlist) => watchlist.name);
  }

  createWatchlist(name: string): void {
    const newWatchlist = sessionGroup(name, this.selectedMarket);
    this.watchlists = [...this.watchlists, newWatchlist];
    this.selectedWatchlistId = newWatchlist.id;
    this.addWatchlistDialogOpen = false;
    this.statusMessage = `${name} added in this session. This backend currently only supports loading and importing watchlists.`;
  }

  saveStagedStocks(stagedStocks: WatchlistItem[]): void {
    if (
      this.isFavoritesList ||
      stagedStocks.length === 0 ||
      this.isSavingStocks
    ) {
      return;
    }
    this.saveStagedStocksToServer(stagedStocks);
  }

  /**
   * Saves the pending stocks to the selected watchlist in the database (all or none), then adds the saved rows
   * to the table and loads their market data. On failure the dialog stays open.
   */
  private saveStagedStocksToServer(stagedStocks: WatchlistItem[]): void {
    const watchlist = this.selectedWatchlist;
    if (!isSavedListId(watchlist.id)) {
      this.addStocksMessage =
        "This watchlist exists only in this session, so stocks cannot be saved to it.";
      return;
    }
    // The name column holds 160 characters; a few US security names are longer.
    const items = stagedStocks.map((stock) => ({
      symbol: stock.symbol,
      name: stock.name.slice(0, 160),
    }));
    const market = this.selectedMarket;
    this.isSavingStocks = true;
    this.addStocksMessage = "";
    this.watchlistsService
      .addItems(market, watchlist.id, items, currentUserId())
      .subscribe({
        next: (saved) => {
          this.isSavingStocks = false;
          this.watchlists = withItemsAdded(
            this.watchlists,
            watchlist.id,
            saved.map((item) => ({ symbol: item.symbol, name: item.name })),
          );
          this.addStocksDialogOpen = false;
          this.statusMessage = `${saved.length} ${saved.length === 1 ? "stock" : "stocks"} saved to ${watchlist.name}.`;
          this.loadMarketData();
        },
        error: (error: unknown) => {
          console.error(
            `[Watchlists] Failed to save stocks to ${market} watchlist ${watchlist.id}`,
            error,
          );
          this.isSavingStocks = false;
          this.addStocksMessage = saveStocksErrorMessage(error);
        },
      });
  }

  /** Shows the new star at once and saves it in the database; it is put back if saving fails. */
  toggleFavoriteSymbol(item: WatchlistItem): void {
    const market = this.selectedMarket;
    const { symbol } = item;
    const requestKey = `${market}:${symbol}`;
    if (this.favoriteSymbolsInFlight.has(requestKey)) {
      return;
    }
    const isFavorite = !this.favoriteSymbolsByMarket[market].has(symbol);
    this.favoriteSymbolsInFlight.add(requestKey);
    this.markFavoriteSymbol(market, symbol, isFavorite);
    this.statusMessage = `${symbol} ${isFavorite ? "added to" : "removed from"} favorites.`;
    this.watchlistsService
      .setStockFavorite(market, symbol, isFavorite, currentUserId())
      .subscribe({
        next: () => this.favoriteSymbolsInFlight.delete(requestKey),
        error: (error: unknown) => {
          console.error(
            `[Watchlists] Failed to save favorite ${symbol} (${market})`,
            error,
          );
          this.favoriteSymbolsInFlight.delete(requestKey);
          this.markFavoriteSymbol(market, symbol, !isFavorite);
          this.statusMessage = `The favorite for ${symbol} could not be saved.`;
        },
      });
  }

  private markFavoriteSymbol(
    market: WatchlistMarket,
    symbol: string,
    isFavorite: boolean,
  ): void {
    const favorites = this.favoriteSymbolsByMarket[market];
    if (isFavorite) {
      favorites.add(symbol);
    } else {
      favorites.delete(symbol);
    }
    if (
      this.selectedMarket === market &&
      this.isFavoritesList &&
      favorites.size === 0
    ) {
      this.selectedWatchlistId = this.watchlists[0]?.id ?? "";
    }
  }

  /**
   * Moves favorites that older versions kept only in this browser into the database. Stocks no longer in any
   * watchlist are dropped. The browser copy stays until every save succeeds, so a failure is retried next time.
   */
  private saveStoredFavorites(market: WatchlistMarket): void {
    const stored = readStoredFavorites(market);
    if (!stored.length) {
      return;
    }
    const listed = new Set(
      this.watchlists.flatMap((list) => list.items.map((item) => item.symbol)),
    );
    const pending = stored.filter(
      (symbol) =>
        listed.has(symbol) && !this.favoriteSymbolsByMarket[market].has(symbol),
    );
    pending.forEach((symbol) =>
      this.favoriteSymbolsByMarket[market].add(symbol),
    );
    from(pending)
      .pipe(
        concatMap((symbol) =>
          this.watchlistsService.setStockFavorite(
            market,
            symbol,
            true,
            currentUserId(),
          ),
        ),
      )
      .subscribe({
        complete: () => clearStoredFavorites(market),
        error: (error: unknown) => {
          console.error(
            `[Watchlists] Failed to move browser favorites (${market}) to the database`,
            error,
          );
          this.statusMessage =
            "Some favorite stocks are not saved yet. They will be saved on a later visit.";
        },
      });
  }

  /** Delete is offered only on saved watchlists (not Favorites, which mixes lists, nor session-only lists). */
  get canDeleteStocks(): boolean {
    return !this.isFavoritesList && isSavedListId(this.selectedWatchlist.id);
  }

  /** Asks for confirmation, deletes the stock from the selected watchlist in the database, then from the table. */
  removeStock(item: WatchlistItem): void {
    const watchlist = this.selectedWatchlist;
    if (
      !this.canDeleteStocks ||
      this.deletingSymbols.has(item.symbol) ||
      !window.confirm(`Remove ${item.symbol} from ${watchlist.name}?`)
    ) {
      return;
    }
    this.deletingSymbols.add(item.symbol);
    const market = this.selectedMarket;
    this.watchlistsService
      .removeItem(market, watchlist.id, item.symbol, currentUserId())
      .subscribe({
        next: () => {
          this.deletingSymbols.delete(item.symbol);
          this.dropItemFromWatchlist(watchlist.id, item.symbol);
          this.statusMessage = `${item.symbol} removed from ${watchlist.name}.`;
        },
        error: (error: unknown) => {
          console.error(
            `[Watchlists] Failed to remove ${item.symbol} from ${market} watchlist ${watchlist.id}`,
            error,
          );
          this.deletingSymbols.delete(item.symbol);
          if (error instanceof HttpErrorResponse && error.status === 404) {
            // Already gone on the server (e.g. deleted in another tab): match the table to the database.
            this.dropItemFromWatchlist(watchlist.id, item.symbol);
            this.statusMessage = `${item.symbol} was no longer in ${watchlist.name}; the table has been updated.`;
            return;
          }
          this.statusMessage = removeStockErrorMessage(
            error,
            item.symbol,
            watchlist.name,
          );
        },
      });
  }

  private dropItemFromWatchlist(watchlistId: string, symbol: string): void {
    this.watchlists = withoutItem(this.watchlists, watchlistId, symbol);
  }

  openDescriptionDialog(item: WatchlistItem): void {
    if (item.profileData?.["description"]) {
      this.descriptionDialogItem = item;
    }
  }

  closeDescriptionDialog(): void {
    this.descriptionDialogItem = null;
  }

  openAiDialog(item: WatchlistItem): void {
    const market = this.selectedMarket;
    if (this.isEtf(item)) {
      const { symbol, name } = analysisSubject(market, item);
      this.etfDialogSubject = { market, symbol, name };
      return;
    }
    this.aiDialogSubject = analysisSubject(market, item);
  }

  closeAiDialog(): void {
    this.aiDialogSubject = null;
    this.etfDialogSubject = null;
  }

  openColumnEditor(): void {
    this.columnEditorMessage = "";
    this.columnsEditorOpen = true;
  }

  saveColumnPreferences(columnKeys: WatchlistColumnKey[]): void {
    this.isSavingColumns = true;
    this.columnEditorMessage = "";
    // Invalidate any preferences request still in flight; it would carry the old columns.
    this.columnPreferencesRequestId++;
    this.columnPreferencesService
      .savePreferences(currentUserId(), columnKeys)
      .subscribe({
        next: () => {
          this.isSavingColumns = false;
          this.columnsEditorOpen = false;
          this.columnEditorMessage = "";
          this.statusMessage =
            "Columns saved. Refreshing the watchlist columns…";
          this.refreshColumnsFromDatabase();
        },
        error: (error: unknown) => {
          this.isSavingColumns = false;
          console.error(
            "[Watchlist columns] Failed to save column preferences",
            error,
          );
          // Keep the editor open so the user can retry; the table keeps showing what is in the database.
          this.columnEditorMessage = saveColumnsErrorMessage(error);
        },
      });
  }

  /** Re-reads the saved columns from the database and redraws the table with exactly those columns. */
  private refreshColumnsFromDatabase(): void {
    const requestId = ++this.columnPreferencesRequestId;
    this.fetchColumnPreferences().subscribe((columnKeys) => {
      if (requestId !== this.columnPreferencesRequestId) {
        return;
      }
      this.visibleColumnKeys = columnKeys;
      this.statusMessage = `${columnKeys.length} columns saved and loaded from your profile.`;
    });
  }

  cancelColumnEditor(): void {
    this.columnsEditorOpen = false;
    this.columnEditorMessage = "";
  }

  /**
   * Loads market data for the selected watchlist. Runs whenever watchlists load or the selection changes. The data
   * arrives merged from folio-market-feed-svc: saved values at once, then again while it refreshes stale ones.
   */
  private loadMarketData(): void {
    this.marketSubscription?.unsubscribe();
    this.showMarketNote("");
    this.isLoadingProfiles = false;
    if (this.isLoadingWatchlists) {
      return;
    }
    if (this.selectedMarket === "India") {
      this.loadTapetideStatus();
      this.watchMarket(
        indiaSymbols(this.selectedWatchlist.items),
        (symbols) => this.indiaMarketService.watchMarketData(symbols, true),
        (response) =>
          this.applyMarketRows(
            "India",
            response,
            indiaApiSymbol,
            applyIndiaMarketRow,
          ),
        indiaMarketErrorMessage,
      );
      return;
    }
    this.watchMarket(
      usSymbols(this.selectedWatchlist.items),
      (symbols) => this.usMarketService.watchMarketData(symbols, true),
      (response) =>
        this.applyMarketRows(
          "US",
          response,
          (symbol) => symbol.trim().toUpperCase(),
          applyUsMarketRow,
        ),
      usMarketErrorMessage,
    );
  }

  /** Follows one market's data for these symbols, showing how many are still being refreshed. */
  private watchMarket<Row extends { symbol: string }>(
    symbols: string[],
    watch: (symbols: string[]) => Observable<MarketResponse<Row>>,
    apply: (response: MarketResponse<Row>) => void,
    errorMessage: (error: unknown) => string,
  ): void {
    if (!symbols.length) {
      return;
    }
    const received = new Set<string>();
    this.isLoadingProfiles = true;
    this.marketSubscription = watch(symbols).subscribe({
      next: (response) => {
        this.isLoadingProfiles = false;
        response.rows.forEach((row) => received.add(row.symbol));
        apply(response);
        const refreshing = response.refreshing.length;
        this.showMarketNote(
          refreshing
            ? `Showing saved data while ${refreshing} stocks are refreshed.`
            : "",
        );
      },
      error: (error: unknown) => {
        console.error(
          `[Market data] Unable to load ${this.selectedMarket} data`,
          error,
        );
        this.isLoadingProfiles = false;
        this.statusMessage = errorMessage(error);
      },
      complete: () => {
        const missing = symbols.filter(
          (symbol) => !received.has(symbol),
        ).length;
        if (missing) {
          this.showMarketNote(
            `No market data yet for ${missing} stocks. Open the list again later.`,
          );
        }
        if (this.selectedMarket === "India") {
          // The refresh may have paused Tapetide.
          this.loadTapetideStatus();
        }
      },
    });
  }

  /** Fills every list of the market that holds a returned symbol. */
  private applyMarketRows<Row extends { symbol: string }>(
    market: WatchlistMarket,
    response: MarketResponse<Row>,
    key: (symbol: string) => string,
    apply: (item: WatchlistItem, row: Row) => WatchlistItem,
  ): void {
    this.watchlists = withMarketRows(
      this.watchlists,
      market,
      response.rows,
      key,
      apply,
    );
  }

  /** Shows or clears a progress note, leaving any other message on screen. */
  private showMarketNote(note: string): void {
    if (!this.statusMessage || this.statusMessage === this.marketNote) {
      this.statusMessage = note;
    }
    this.marketNote = note;
  }

  private sortByColumn(items: WatchlistItem[]): WatchlistItem[] {
    const key = this.sortColumnKey;
    return key
      ? sortRows(items, (item) => columnValue(item, key), this.sortDirection)
      : items;
  }

  ngOnDestroy(): void {
    this.watchlistOrderSubscription?.unsubscribe();
    this.marketSubscription?.unsubscribe();
    this.tapetideStatusSubscription?.unsubscribe();
    this.additionsSubscription.unsubscribe();
  }

  /** A save from the + in an AI analysis popup: the row appears in its list without reloading the page. */
  private showAddition({ market, watchlistId, item }: WatchlistAddition): void {
    if (market !== this.selectedMarket) {
      return;
    }
    const id = String(watchlistId);
    this.watchlists = withItemsAdded(this.watchlists, id, [
      { symbol: item.symbol, name: item.name },
    ]);
    if (
      this.selectedWatchlistId === id ||
      this.selectedWatchlistId === FAVORITES_LIST_ID
    ) {
      this.loadMarketData();
    }
  }

  private loadTapetideStatus(): void {
    this.tapetideStatusSubscription?.unsubscribe();
    this.tapetideStatusSubscription = this.tapetideProfileService
      .getStatus()
      .subscribe({
        next: (status) => {
          this.tapetideStatus = status;
        },
        error: (error: unknown) =>
          console.error("[Tapetide] Failed to load status", error),
      });
  }

  /** Header note naming where the page's data comes from. */
  get marketDataNote(): string {
    return marketDataNote(this.selectedMarket, this.tapetideStatus?.available);
  }

  /** Shown on the India page while the backend has paused Tapetide. */
  get tapetidePauseNotice(): string {
    const status = this.tapetideStatus;
    if (this.selectedMarket !== "India" || !status || status.available) {
      return "";
    }
    const until = timestamp(status.pausedUntil);
    return tapetidePauseMessage(
      until === undefined ? undefined : formatIndiaDate(until),
    );
  }

  /** Reads the lists again, keeping the import's summary on screen. */
  reloadAfterImport(): void {
    this.loadWatchlists(this.selectedMarket, true);
  }

  /** Loads every watchlist of the market (all API pages) together with the saved table columns. */
  private loadWatchlists(
    market: WatchlistMarket,
    preserveStatusMessage = false,
  ): void {
    const requestId = ++this.watchlistRequestId;
    this.isLoadingWatchlists = true;
    this.watchlists = [];
    this.selectedWatchlistId = "";
    if (!preserveStatusMessage) {
      this.statusMessage = "";
    }

    // The table is drawn only after both arrive, so rows always appear with the saved columns and order.
    const columnsRequestId = ++this.columnPreferencesRequestId;
    forkJoin({
      watchlists: this.watchlistsService.getWatchlists(market),
      columnKeys: this.fetchColumnPreferences(),
    }).subscribe({
      next: ({ watchlists: response, columnKeys }) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        if (columnsRequestId === this.columnPreferencesRequestId) {
          this.visibleColumnKeys = columnKeys;
        }
        this.applyWatchlists(response, market);
      },
      error: (error: unknown) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        this.watchlists = [];
        this.selectedWatchlistId = "";
        this.isLoadingWatchlists = false;
        console.error("[Watchlists] Failed to load watchlists", error);
        this.statusMessage = loadWatchlistsErrorMessage(error);
      },
    });
  }

  private applyWatchlists(
    response: ApiWatchlist[],
    market: WatchlistMarket,
  ): void {
    const watchlists = response.map(toWatchlistGroup);
    this.favoriteSymbolsByMarket[market] = favoriteSymbolsOf(response);
    // Keep the server's order (favorites first, then the rest).
    this.watchlists = watchlists;
    this.savedWatchlistOrder = watchlists.map((watchlist) => watchlist.id);
    this.saveStoredFavorites(market);
    // USA preselects the hardcoded default (TOP) wherever it sits in the list; otherwise the first watchlist.
    const defaultWatchlist =
      market === "US"
        ? this.watchlists.find((watchlist) => isDefaultWatchlist(watchlist))
        : undefined;
    this.selectedWatchlistId =
      (defaultWatchlist ?? this.watchlists[0])?.id ?? "";
    this.resetSortToMarketCap();
    this.isLoadingWatchlists = false;
    this.loadMarketData();
  }

  /**
   * Fetches the user's saved columns (sorted by displayOrder). Never errors: a 404 means the user has
   * not saved any yet, and any other failure is logged; both fall back to the default columns.
   */
  private fetchColumnPreferences(): Observable<WatchlistColumnKey[]> {
    return this.columnPreferencesService.getPreferences(currentUserId()).pipe(
      map((response) => {
        const savedColumns = columnKeysFromResponse(response);
        return savedColumns.length ? savedColumns : [...DEFAULT_COLUMN_KEYS];
      }),
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse && error.status === 404)) {
          console.error(
            "[Watchlist columns] Failed to load column preferences; showing default columns",
            error,
          );
        }
        return of([...DEFAULT_COLUMN_KEYS]);
      }),
    );
  }
}
