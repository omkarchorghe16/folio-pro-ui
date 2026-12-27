import { signal } from '@angular/core';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { isEtf, listingsOf } from './etf-symbols';

/** What the exchanges' symbol lists say: which symbols are ETFs, and where a stock is listed. Loaded once per page. */
export class WatchlistSymbolDirectory {
  /** India: bare NSE symbols of every listed ETF, loaded once from folio-market-feed-svc. */
  private readonly indiaEtfSymbols = signal(new Set<string>());
  /** US ETF tickers from the Nasdaq Trader directory, with '.' and '-' class separators both stored. */
  private readonly usEtfSymbols = signal(new Set<string>());
  /** Listing exchange by ticker of the loaded market, from the same lists; the research links need it. */
  readonly exchanges = signal<ReadonlyMap<string, string>>(new Map());

  constructor(
    private readonly nseSymbols: NseSymbolsService,
    private readonly usSymbols: UsSymbolsService,
    private readonly setStatus: (message: string) => void,
  ) {}

  load(market: WatchlistMarket): void {
    if (market === 'India') {
      this.loadIndia();
    } else {
      this.loadUs();
    }
  }

  isEtf(market: WatchlistMarket, item: WatchlistItem): boolean {
    return isEtf(market, item, { india: this.indiaEtfSymbols(), us: this.usEtfSymbols() });
  }

  private loadIndia(): void {
    this.nseSymbols.listAll().subscribe({
      next: (symbols) => {
        const listings = listingsOf(symbols);
        this.indiaEtfSymbols.set(listings.etfs);
        this.exchanges.set(listings.exchanges);
      },
      error: (error: unknown) => {
        console.error('[NSE] Could not load the symbol list; ETF rows are detected from ticker names only', error);
        this.setStatus('Could not load the India symbol list, so some ETF rows may not be marked and some research links may not open.');
      },
    });
  }

  private loadUs(): void {
    this.usSymbols.listAll().subscribe({
      next: (symbols) => {
        const listings = listingsOf(symbols);
        this.usEtfSymbols.set(listings.etfs);
        this.exchanges.set(listings.exchanges);
      },
      error: (error: unknown) => {
        console.error('[US symbols] Could not load the symbol list; ETF rows are detected from company profiles only', error);
        this.setStatus('Could not load the US symbol list, so some ETF rows may not be marked and some research links may not open.');
      },
    });
  }
}
