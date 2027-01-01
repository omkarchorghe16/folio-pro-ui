import { CompareLinkComponent } from '../compare/compare-link.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Observable, catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { IndiaMarketRow, IndiaMarketService } from '../../core/market/india-market.service';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { UsMarketRow, UsMarketService } from '../../core/market/us-market.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { WatchlistAddition, WatchlistAdditionsService } from '../../core/watchlists/watchlist-additions.service';
import { StockSubject } from '../../core/watchlists/stock-analysis.models';
import { ApiWatchlist, WatchlistsService } from '../../core/watchlists/watchlists.service';
import { ResearchLinksComponent } from '../../shared/components/research-links/research-links.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { companyName } from '../../shared/components/stock-search/stock-matches';
import { indiaApiSymbol } from '../../shared/utils/india-symbol';
import { toPromptText } from '../../shared/utils/prompt-text';
import { EtfAnalysisComponent } from '../etf/etf-analysis.component';
import { StockAnalysisComponent } from '../watchlists/stock-analysis/stock-analysis.component';
import { figureGroups, priceRanges, toStockItem } from './stock-view';
import { AddToWatchlistComponent } from '../../shared/components/add-to-watchlist/add-to-watchlist.component';
import { AppNumberPipe } from '../../shared/pipes/app-number.pipe';

/** What is known about the stock before its price: its name in the lists and the watchlists that hold it. */
interface Listing {
  market: WatchlistMarket;
  symbol: string;
  name: string;
  exchange: string | null;
  isListed: boolean;
  /** True when the symbol list names it an ETF: it gets the ETF analysis instead of the stock analysis. */
  isEtf: boolean;
  /** Null when the watchlists could not be loaded. */
  watchlists: string[] | null;
}

interface StockData {
  listing: Listing;
  row: UsMarketRow | IndiaMarketRow | null;
}

/**
 * The full analysis of one US or NSE stock: its saved market values, the watchlists that hold it and its AI analysis,
 * which is read from the database first; a provider is asked only when none is saved.
 */
@Component({
  selector: 'app-stock-page',
  standalone: true,
  imports: [
    CompareLinkComponent,
    AddToWatchlistComponent,
    EtfAnalysisComponent,
    AppNumberPipe,
    ShellComponent,
    ResearchLinksComponent,
    StockAnalysisComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-page.component.html',
  styleUrl: './stock-page.component.scss',
})
export class StockPageComponent {
  private readonly watchlists = inject(WatchlistsService);
  private readonly usSymbols = inject(UsSymbolsService);
  private readonly nseSymbols = inject(NseSymbolsService);
  private readonly usMarket = inject(UsMarketService);
  private readonly indiaMarket = inject(IndiaMarketService);

  readonly data = signal<StockData | null>(null);
  /** Set once for each stock, so that a price refresh does not reload its analysis. */
  readonly subject = signal<StockSubject | null>(null);

  readonly item = computed(() => {
    const data = this.data();
    return data ? toStockItem(data.listing.market, data.listing.symbol, data.listing.name, data.row) : null;
  });
  readonly figures = computed(() => {
    const item = this.item();
    return item ? figureGroups(item, this.data()!.listing.market) : [];
  });
  readonly ranges = computed(() => {
    const item = this.item();
    return item ? priceRanges(item) : [];
  });
  /** A ticker that no list, watchlist or provider knows is not analysed, so no quota is spent on a mistyped one. */
  readonly isUnknown = computed(() => {
    const data = this.data();
    return !!data && !data.listing.isListed && !data.listing.watchlists?.length && !data.row?.price;
  });

  constructor() {
    inject(WatchlistAdditionsService)
      .added$.pipe(takeUntilDestroyed())
      .subscribe((addition) => this.showAddition(addition));
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => ({
          market: (params.get('market')?.toLowerCase() === 'india' ? 'India' : 'US') as WatchlistMarket,
          symbol: (params.get('symbol') ?? '').trim().toUpperCase(),
        })),
        tap(() => {
          this.data.set(null);
          this.subject.set(null);
        }),
        switchMap(({ market, symbol }) => combineLatest([this.listing(market, symbol), this.marketRow(market, symbol)])),
        takeUntilDestroyed(),
      )
      .subscribe(([listing, row]) => {
        this.data.set({ listing, row });
        if (!this.subject() && !this.isUnknown() && !listing.isEtf) {
          this.subject.set({
            market: listing.market,
            symbol: listing.symbol,
            name: toPromptText(this.item()?.name),
            sector: toPromptText(row?.sector?.value),
            industry: toPromptText(row?.industry?.value),
            watchlists: toPromptText(listing.watchlists?.join(', ')),
          });
        }
      });
  }

  /** A save from the + of this page or of its analysis; only this stock changes the list shown. */
  private showAddition({ market, watchlistName, item }: WatchlistAddition): void {
    const data = this.data();
    if (data?.listing.watchlists && data.listing.market === market && data.listing.symbol === item.symbol) {
      const watchlists = [...data.listing.watchlists, watchlistName];
      this.data.set({ ...data, listing: { ...data.listing, watchlists } });
    }
  }

  private listing(market: WatchlistMarket, symbol: string): Observable<Listing> {
    const symbols$: Observable<{ symbol: string; name: string | null; exchange?: string | null; type?: string }[]> =
      market === 'US' ? this.usSymbols.search(symbol, 20) : this.nseSymbols.search(symbol, 20);
    return combineLatest([
      symbols$.pipe(catchError(() => of([]))),
      this.watchlists.getWatchlists(market).pipe(catchError(() => of<ApiWatchlist[] | null>(null))),
    ]).pipe(
      map(([symbols, lists]) => {
        const listed = symbols.find((item) => item.symbol.toUpperCase() === symbol);
        const isSame = (saved: string) => (market === 'India' ? indiaApiSymbol(saved) : saved.trim().toUpperCase()) === symbol;
        const holding = lists?.filter((list) => list.items.some((item) => isSame(item.symbol))) ?? null;
        const savedName = holding?.[0]?.items.find((item) => isSame(item.symbol))?.name;
        return {
          market,
          symbol,
          name: savedName || companyName(listed?.name) || symbol,
          exchange: listed?.exchange ?? null,
          isListed: !!listed,
          isEtf: listed?.type === 'ETF',
          watchlists: holding?.map((list) => list.name) ?? null,
        };
      }),
    );
  }

  /** The saved values at once, then newer ones while the backend refreshes them; null when they cannot be read. */
  private marketRow(market: WatchlistMarket, symbol: string): Observable<UsMarketRow | IndiaMarketRow | null> {
    const response$: Observable<{ rows: (UsMarketRow | IndiaMarketRow)[] }> =
      market === 'US' ? this.usMarket.watchMarketData([symbol], true) : this.indiaMarket.watchMarketData([symbol], true);
    return response$.pipe(
      map((response) => response.rows.find((row) => row.symbol === symbol) ?? null),
      catchError(() => of(null)),
    );
  }
}
