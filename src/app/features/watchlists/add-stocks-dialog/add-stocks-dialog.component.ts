import { NgTemplateOutlet } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, signal } from '@angular/core';
import { Observable, Subject, Subscription, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { NseSymbol, NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbol, UsSymbolsService } from '../../../core/market/us-symbols.service';
import { indiaApiSymbol } from '../../../shared/utils/india-symbol';
import { symbolSearchErrorMessage } from '../watchlist-messages';
import { BackdropClickDirective } from '../../../shared/directives/backdrop-click.directive';

/** Wait this long after the last keystroke, then ask for this many matches (NSE and BSE on India, Nasdaq Trader on US). */
const SYMBOL_SEARCH_DEBOUNCE_MS = 250;
const SYMBOL_SUGGESTION_LIMIT = 20;

/** One match of the search, and where it already is ('' when it can be added). */
interface StockSuggestion {
  item: SymbolMatch;
  added: string;
}

/** A match of the symbol list. */
interface SymbolMatch extends WatchlistItem {
  /** An Indian company that is only on BSE. */
  onlyOnBse?: boolean;
}

/** The Add stocks popup: searches the market's symbol list and collects the stocks to add. The page saves them. */
@Component({
  selector: 'app-add-stocks-dialog',
  standalone: true,
  imports: [BackdropClickDirective, NgTemplateOutlet],
  templateUrl: './add-stocks-dialog.component.html',
  styles: [':host { display:contents; }'],
})
export class AddStocksDialogComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) market: WatchlistMarket = 'US';
  /** The list the stocks are added to. */
  @Input({ required: true }) watchlist!: WatchlistGroup;
  /** Every list of the market, to recognize a stock by its symbol or name. */
  @Input() watchlists: WatchlistGroup[] = [];
  @Input() saving = false;
  /** Why the last save failed. */
  @Input() saveError = '';
  @Output() readonly save = new EventEmitter<WatchlistItem[]>();
  @Output() readonly closed = new EventEmitter<void>();

  readonly stockSearchText = signal('');
  readonly stagedStocks = signal<WatchlistItem[]>([]);
  readonly message = signal('');
  /** India or US symbol-list matches for the text in the search box. */
  readonly symbolSuggestions = signal<SymbolMatch[]>([]);
  readonly isSearchingSymbols = signal(false);
  readonly symbolSearchMessage = signal('');
  /** Query whose results are in symbolSuggestions, so "no matches" is shown only for a finished search. */
  readonly symbolSearchedQuery = signal('');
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
    if (changes['saveError']) {
      this.message.set(this.saveError);
    }
  }

  ngOnDestroy(): void {
    this.symbolSearchSubscription?.unsubscribe();
  }

  /** The matches in the order of the search; one that cannot be added says why instead of being left out. */
  get stockSuggestions(): StockSuggestion[] {
    return this.symbolSuggestions().map((item) => ({ item, added: this.addedNote(item.symbol) }));
  }

  /** Name of the symbol list searched. */
  get symbolListLabel(): string {
    return this.market === 'India' ? 'India' : 'US';
  }

  updateStockSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.stockSearchText.set(event.target.value);
      this.message.set('');
      this.symbolSearchText$.next(this.stockSearchText());
    }
  }

  addStockFromInput(event: Event): void {
    event.preventDefault();
    const query = this.stockSearchText().trim();
    if (!query) {
      this.message.set('Type a stock name or ticker symbol first.');
      return;
    }
    const match =
      this.symbolSuggestions().find((item) => item.symbol.toLowerCase() === query.toLowerCase()) ??
      this.watchlists
        .flatMap((watchlist) => watchlist.items)
        .find((item) => item.symbol.toLowerCase() === query.toLowerCase() || item.name.toLowerCase() === query.toLowerCase());
    if (match) {
      this.stageStock(match);
      return;
    }
    const symbol = query.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9.&$-]{1,15}$/.test(symbol)) {
      this.message.set('Enter a ticker symbol or choose a matching asset from the suggestions.');
      return;
    }
    if (this.isAlreadyAdded(symbol)) {
      this.message.set(`${symbol} is already in this watchlist or the pending list.`);
      return;
    }
    this.stageStock({
      symbol,
      name: symbol,
      price: 0,
      change: 0,
      trend: 'Neutral',
      assetType: 'Stock',
      sector: '—',
      volume: '—',
    });
  }

  /** Saves the staged stocks, or says that there are none. */
  saveStaged(): void {
    if (this.saving) {
      return;
    }
    if (!this.stagedStocks().length) {
      this.message.set('Add at least one stock before saving.');
      return;
    }
    this.save.emit(this.stagedStocks());
  }

  stageStock({ onlyOnBse: _, ...item }: SymbolMatch): void {
    if (this.isAlreadyAdded(item.symbol)) {
      this.message.set(`${item.symbol} is already in this watchlist or the pending list.`);
      return;
    }
    this.stagedStocks.set([...this.stagedStocks(), { ...item }]);
    this.stockSearchText.set('');
    this.message.set('');
    this.resetSymbolSearch();
  }

  removeStagedStock(index: number): void {
    this.stagedStocks.set(this.stagedStocks().filter((_, itemIndex) => itemIndex !== index));
  }

  private isAlreadyAdded(symbol: string): boolean {
    return this.addedNote(symbol) !== '';
  }

  /** Whether the symbol is in the open watchlist or the pending list (India ignores a .NS/.BO suffix), in words. */
  private addedNote(symbol: string): string {
    const key = this.symbolKey(symbol);
    const holds = (items: WatchlistItem[]) => items.some((item) => this.symbolKey(item.symbol) === key);
    if (holds(this.watchlist.items)) {
      return 'Already in this watchlist';
    }
    return holds(this.stagedStocks()) ? 'Selected below' : '';
  }

  private symbolKey(symbol: string): string {
    return this.market === 'India' ? indiaApiSymbol(symbol) : symbol;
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
            return of({ query, items: [] as WatchlistItem[], error: '' });
          }
          this.isSearchingSymbols.set(true);
          const search: Observable<SymbolMatch[]> =
            this.market === 'India'
              ? this.nseSymbolsService
                  .search(query, SYMBOL_SUGGESTION_LIMIT)
                  .pipe(map((symbols) => symbols.map((symbol) => this.nseSymbolToItem(symbol))))
              : this.usSymbolsService
                  .search(query, SYMBOL_SUGGESTION_LIMIT)
                  .pipe(map((symbols) => symbols.map((symbol) => this.usSymbolToItem(symbol))));
          return search.pipe(
            map((items) => ({ query, items, error: '' })),
            catchError((error: unknown) => {
              console.error(`[${this.symbolListLabel} symbols] Search failed for "${query}"`, error);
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
        this.isSearchingSymbols.set(false);
        if (query !== this.stockSearchText().trim()) {
          return;
        }
        this.symbolSuggestions.set(items);
        this.symbolSearchMessage.set(error);
        this.symbolSearchedQuery.set(error ? '' : query);
      });
  }

  private resetSymbolSearch(): void {
    this.symbolSuggestions.set([]);
    this.symbolSearchMessage.set('');
    this.symbolSearchedQuery.set('');
    this.isSearchingSymbols.set(false);
    this.symbolSearchText$.next('');
  }

  private nseSymbolToItem(symbol: NseSymbol): SymbolMatch {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      price: 0,
      change: 0,
      trend: 'Neutral',
      assetType: symbol.type === 'ETF' ? 'ETF' : 'Stock',
      sector: '—',
      volume: '—',
      onlyOnBse: symbol.exchange === 'BSE',
    };
  }

  private usSymbolToItem(symbol: UsSymbol): WatchlistItem {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      assetType: symbol.type === 'ETF' ? 'ETF' : 'Stock',
    };
  }
}
