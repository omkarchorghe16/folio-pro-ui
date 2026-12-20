import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from "@angular/core";
import {
  Observable,
  Subject,
  Subscription,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from "rxjs";
import {
  WatchlistGroup,
  WatchlistItem,
  WatchlistMarket,
} from "../../../core/portfolio/wealth.models";
import {
  NseSymbol,
  NseSymbolsService,
} from "../../../core/market/nse-symbols.service";
import {
  UsSymbol,
  UsSymbolsService,
} from "../../../core/market/us-symbols.service";
import { indiaApiSymbol } from "../../../shared/utils/india-symbol";
import { symbolSearchErrorMessage } from "../watchlist-messages";

/** Wait this long after the last keystroke, then ask for this many matches (NSE on India, Nasdaq Trader on US). */
const SYMBOL_SEARCH_DEBOUNCE_MS = 250;
const SYMBOL_SUGGESTION_LIMIT = 20;

/** The Add stocks popup: searches the market's symbol list and collects the stocks to add. The page saves them. */
@Component({
  selector: "app-add-stocks-dialog",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [],
  templateUrl: "./add-stocks-dialog.component.html",
  styles: [":host { display:contents; }"],
})
export class AddStocksDialogComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) market: WatchlistMarket = "US";
  /** The list the stocks are added to. */
  @Input({ required: true }) watchlist!: WatchlistGroup;
  /** Every list of the market, to recognize a stock by its symbol or name. */
  @Input() watchlists: WatchlistGroup[] = [];
  @Input() saving = false;
  /** Why the last save failed. */
  @Input() saveError = "";
  @Output() readonly save = new EventEmitter<WatchlistItem[]>();
  @Output() readonly closed = new EventEmitter<void>();

  stockSearchText = "";
  stagedStocks: WatchlistItem[] = [];
  message = "";
  /** NSE (India) or US symbol-directory matches for the text in the search box. */
  symbolSuggestions: WatchlistItem[] = [];
  isSearchingSymbols = false;
  symbolSearchMessage = "";
  /** Query whose results are in symbolSuggestions, so "no matches" is shown only for a finished search. */
  symbolSearchedQuery = "";
  private readonly symbolSearchText$ = new Subject<string>();
  private symbolSearchSubscription?: Subscription;

  constructor(
    private readonly nseSymbolsService: NseSymbolsService,
    private readonly usSymbolsService: UsSymbolsService,
  ) {}

  ngOnInit(): void {
    this.symbolSearchSubscription = this.watchSymbolSearch();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["saveError"]) {
      this.message = this.saveError;
    }
  }

  ngOnDestroy(): void {
    this.symbolSearchSubscription?.unsubscribe();
  }

  get stockSuggestions(): WatchlistItem[] {
    return this.symbolSuggestions.filter(
      (item) => !this.isAlreadyAdded(item.symbol),
    );
  }

  /** Name of the symbol list searched. */
  get symbolListLabel(): string {
    return this.market === "India" ? "NSE" : "US";
  }

  updateStockSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.stockSearchText = event.target.value;
      this.message = "";
      this.symbolSearchText$.next(this.stockSearchText);
    }
  }

  addStockFromInput(event: Event): void {
    event.preventDefault();
    const query = this.stockSearchText.trim();
    if (!query) {
      this.message = "Type a stock name or ticker symbol first.";
      return;
    }
    const match =
      this.symbolSuggestions.find(
        (item) => item.symbol.toLowerCase() === query.toLowerCase(),
      ) ??
      this.watchlists
        .flatMap((watchlist) => watchlist.items)
        .find(
          (item) =>
            item.symbol.toLowerCase() === query.toLowerCase() ||
            item.name.toLowerCase() === query.toLowerCase(),
        );
    if (match) {
      this.stageStock(match);
      return;
    }
    const symbol = query.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9.&$-]{1,15}$/.test(symbol)) {
      this.message =
        "Enter a ticker symbol or choose a matching asset from the suggestions.";
      return;
    }
    if (this.isAlreadyAdded(symbol)) {
      this.message = `${symbol} is already in this watchlist or the pending list.`;
      return;
    }
    this.stageStock({
      symbol,
      name: symbol,
      price: 0,
      change: 0,
      trend: "Neutral",
      assetType: "Stock",
      sector: "—",
      volume: "—",
    });
  }

  /** Saves the staged stocks, or says that there are none. */
  saveStaged(): void {
    if (this.saving) {
      return;
    }
    if (!this.stagedStocks.length) {
      this.message = "Add at least one stock before saving.";
      return;
    }
    this.save.emit(this.stagedStocks);
  }

  stageStock(item: WatchlistItem): void {
    if (this.isAlreadyAdded(item.symbol)) {
      this.message = `${item.symbol} is already in this watchlist or the pending list.`;
      return;
    }
    this.stagedStocks = [...this.stagedStocks, { ...item }];
    this.stockSearchText = "";
    this.message = "";
    this.resetSymbolSearch();
  }

  removeStagedStock(index: number): void {
    this.stagedStocks = this.stagedStocks.filter(
      (_, itemIndex) => itemIndex !== index,
    );
  }

  /** True when the symbol is in the open watchlist or the pending list (India ignores a .NS/.BO suffix). */
  private isAlreadyAdded(symbol: string): boolean {
    const key = this.symbolKey(symbol);
    return [...this.watchlist.items, ...this.stagedStocks].some(
      (item) => this.symbolKey(item.symbol) === key,
    );
  }

  private symbolKey(symbol: string): string {
    return this.market === "India" ? indiaApiSymbol(symbol) : symbol;
  }

  /**
   * Type-ahead: debounces the search box, calls GET /api/india/nse/symbols (India) or /api/us/nasdaq/symbols (US),
   * and drops any response that is no longer for the current text (switchMap also cancels the superseded request).
   */
  private watchSymbolSearch(): Subscription {
    return this.symbolSearchText$
      .pipe(
        map((text) => text.trim()),
        debounceTime(SYMBOL_SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((query) => {
          if (!query) {
            return of({ query, items: [] as WatchlistItem[], error: "" });
          }
          this.isSearchingSymbols = true;
          const search: Observable<WatchlistItem[]> =
            this.market === "India"
              ? this.nseSymbolsService
                  .search(query, SYMBOL_SUGGESTION_LIMIT)
                  .pipe(
                    map((symbols) =>
                      symbols.map((symbol) => this.nseSymbolToItem(symbol)),
                    ),
                  )
              : this.usSymbolsService
                  .search(query, SYMBOL_SUGGESTION_LIMIT)
                  .pipe(
                    map((symbols) =>
                      symbols.map((symbol) => this.usSymbolToItem(symbol)),
                    ),
                  );
          return search.pipe(
            map((items) => ({ query, items, error: "" })),
            catchError((error: unknown) => {
              console.error(
                `[${this.symbolListLabel} symbols] Search failed for "${query}"`,
                error,
              );
              return of({
                query,
                items: [] as WatchlistItem[],
                error: symbolSearchErrorMessage(error, this.market),
              });
            }),
          );
        }),
      )
      .subscribe(({ query, items, error }) => {
        this.isSearchingSymbols = false;
        if (query !== this.stockSearchText.trim()) {
          return;
        }
        this.symbolSuggestions = items;
        this.symbolSearchMessage = error;
        this.symbolSearchedQuery = error ? "" : query;
      });
  }

  private resetSymbolSearch(): void {
    this.symbolSuggestions = [];
    this.symbolSearchMessage = "";
    this.symbolSearchedQuery = "";
    this.isSearchingSymbols = false;
    this.symbolSearchText$.next("");
  }

  private nseSymbolToItem(symbol: NseSymbol): WatchlistItem {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      price: 0,
      change: 0,
      trend: "Neutral",
      assetType: symbol.type === "ETF" ? "ETF" : "Stock",
      sector: "—",
      volume: "—",
    };
  }

  private usSymbolToItem(symbol: UsSymbol): WatchlistItem {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      assetType: symbol.type === "ETF" ? "ETF" : "Stock",
    };
  }
}
