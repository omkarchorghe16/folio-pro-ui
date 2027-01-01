import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, take } from 'rxjs';
import { latestAnalysis } from '../../core/ai/latest-analysis';
import { CryptoAnalysisService } from '../../core/crypto/crypto-analysis.service';
import { CryptoCatalogService } from '../../core/crypto/crypto-catalog.service';
import { CryptoCoin, CryptoSubject } from '../../core/crypto/crypto.models';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { EtfSubject } from '../../core/etf/etf.models';
import { IndiaMarketRow, IndiaMarketService } from '../../core/market/india-market.service';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { UsMarketRow, UsMarketService } from '../../core/market/us-market.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { MutualFundAnalysisService } from '../../core/mutual-funds/mutual-fund-analysis.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { AiProvider } from '../../core/sectors/sector-research.models';
import { StockAnalysisService } from '../../core/watchlists/stock-analysis.service';
import { StockSubject } from '../../core/watchlists/stock-analysis.models';
import { WatchlistsService } from '../../core/watchlists/watchlists.service';
import { companyName } from '../../shared/components/stock-search/stock-matches';
import { indiaApiSymbol } from '../../shared/utils/india-symbol';
import { FundIds } from '../../shared/utils/research-links';
import { toPromptText } from '../../shared/utils/prompt-text';
import { cryptoTopics, etfTopics, fundTopics, stockTopics } from './compare-analysis';
import { fundFigureTopics, marketTopics } from './compare-figures';
import { Topic } from './compare-topics';

export type CompareKind = 'stock' | 'etf' | 'fund' | 'crypto';

/** What can be put on one side. */
export interface ComparePick {
  kind: CompareKind;
  market: WatchlistMarket;
  /** The ticker, or a fund's scheme code. */
  id: string;
  /** The ticker people know; null for a fund. */
  ticker: string | null;
  name: string;
}

/** The figures the services saved, not an AI's. */
export interface SideFigures {
  topics: Topic[];
  /** For the prompt of a new stock analysis. */
  sector: string | null;
  industry: string | null;
  /** What other websites know a fund by. */
  fund?: FundIds;
}

/** The one analysis of a pick, whichever AI wrote it, and how a new one is going. */
export interface SideAnalysis {
  written: { provider: AiProvider; model: string; generatedAt: string | null; topics: Topic[] } | null;
  isWriting: boolean;
  failures: { message: string }[];
  /** True when no AI provider can be asked. */
  hasNoProvider: boolean;
}

/** What every analysis endpoint answers with. */
interface Analyses<Content> {
  analyses: { provider: AiProvider; model: string; generatedAt: string | null; content: Content }[];
  pending: AiProvider[];
  failures: { message: string }[];
  providers: { configured: boolean }[];
}

const MATCHES = 10;

/** Finds, reads and asks for whatever the Compare page puts side by side, from the services of each kind's own page. */
@Injectable({ providedIn: 'root' })
export class CompareSourceService {
  private readonly usSymbols = inject(UsSymbolsService);
  private readonly nseSymbols = inject(NseSymbolsService);
  private readonly usMarket = inject(UsMarketService);
  private readonly indiaMarket = inject(IndiaMarketService);
  private readonly stocks = inject(StockAnalysisService);
  private readonly watchlists = inject(WatchlistsService);
  private readonly etfs = inject(EtfAnalysisService);
  private readonly etfCatalog = inject(EtfCatalogService);
  private readonly funds = inject(MutualFundService);
  private readonly fundAnalyses = inject(MutualFundAnalysisService);
  private readonly coins = inject(CryptoCatalogService);
  private readonly coinAnalyses = inject(CryptoAnalysisService);

  search(kind: CompareKind, market: WatchlistMarket, query: string): Observable<ComparePick[]> {
    switch (kind) {
      case 'fund':
        return this.funds
          .findFunds({ q: query, size: MATCHES })
          .pipe(map(({ funds }) => funds.map((fund) => ({ kind, market, id: fund.schemeCode, ticker: null, name: fund.name }))));
      case 'crypto':
        return this.coins.getCatalog().pipe(map(({ coins }) => matchingCoins(coins, query).map((coin) => toCoinPick(coin, market))));
      default: {
        const list = market === 'India' ? this.nseSymbols : this.usSymbols;
        const matches$: Observable<{ symbol: string; name: string | null }[]> = list.search(
          query,
          MATCHES,
          kind === 'etf' ? 'ETF' : 'EQUITY',
        );
        return matches$.pipe(
          map((matches) =>
            matches.map(({ symbol, name }) => ({ kind, market, id: symbol, ticker: symbol, name: companyName(name) || symbol })),
          ),
        );
      }
    }
  }

  /** The saved figures, then newer ones while the service refreshes them. Coins have none. */
  figures(pick: ComparePick): Observable<SideFigures> {
    if (pick.kind === 'fund') {
      return this.funds
        .getFund(pick.id)
        .pipe(
          map((fund) => ({ topics: fundFigureTopics(fund), sector: null, industry: null, fund: { slug: fund.slug, isin: fund.isin } })),
        );
    }
    if (pick.kind === 'crypto') {
      return of({ topics: [], sector: null, industry: null });
    }
    const response$: Observable<{ rows: (UsMarketRow | IndiaMarketRow)[] }> =
      pick.market === 'US' ? this.usMarket.watchMarketData([pick.id], true) : this.indiaMarket.watchMarketData([pick.id], true);
    return response$.pipe(
      map(({ rows }) => {
        const row = rows.find((candidate) => candidate.symbol === pick.id) ?? null;
        return {
          topics: marketTopics(pick.market, pick.id, row),
          sector: row?.sector?.value ?? null,
          industry: row?.industry?.value ?? null,
        };
      }),
    );
  }

  /** What is saved; never calls an AI provider. */
  saved(pick: ComparePick): Observable<SideAnalysis> {
    switch (pick.kind) {
      case 'stock':
        return this.stocks.getAnalyses(stockSubject(pick, null)).pipe(toSide((content) => stockTopics(content, pick.market)));
      case 'etf':
        return this.etfs.getAnalyses(etfSubject(pick)).pipe(toSide(etfTopics));
      case 'fund':
        return this.fundAnalyses.getAnalyses('FUND', pick.id).pipe(toSide(fundTopics));
      case 'crypto':
        return this.coinAnalyses.getAnalyses(coinSubject(pick)).pipe(toSide(cryptoTopics));
    }
  }

  /**
   * The saved analysis; an AI is asked only when the database has none and none is being written. It is read again here,
   * because it can have been written on the kind's own page since the pick.
   */
  savedOrNew(pick: ComparePick, figures: SideFigures | null): Observable<SideAnalysis> {
    return this.saved(pick).pipe(switchMap((state) => (state.written || state.isWriting ? of(state) : this.request(pick, figures))));
  }

  /**
   * The same request as the kind's own page sends, so the same prompt and the same saved row. It uses the AI provider's quota.
   * The answer arrives while the analysis is still being written.
   */
  private request(pick: ComparePick, figures: SideFigures | null): Observable<SideAnalysis> {
    switch (pick.kind) {
      case 'stock':
        return this.stockRequest(pick, figures).pipe(
          switchMap((subject) => this.stocks.requestAnalysis(subject, 'AUTO')),
          toSide((content) => stockTopics(content, pick.market)),
        );
      case 'etf':
        return this.etfRequest(pick).pipe(
          switchMap((subject) => this.etfs.requestAnalysis(subject, 'AUTO')),
          toSide(etfTopics),
        );
      case 'fund':
        return this.fundAnalyses.requestAnalysis('FUND', pick.id, 'AUTO').pipe(toSide(fundTopics));
      case 'crypto':
        return this.coinAnalyses.requestAnalysis(coinSubject(pick), 'AUTO').pipe(toSide(cryptoTopics));
    }
  }

  /** With the sector, the industry and the person's watchlists of the stock, as its own page sends them. */
  private stockRequest(pick: ComparePick, figures: SideFigures | null): Observable<StockSubject> {
    const isSame = (saved: string): boolean =>
      (pick.market === 'India' ? indiaApiSymbol(saved) : saved.trim().toUpperCase()) === pick.id.toUpperCase();
    return forkJoin({
      facts: figures
        ? of(figures)
        : this.figures(pick).pipe(
            take(1),
            catchError(() => of(null)),
          ),
      lists: this.watchlists.getWatchlists(pick.market).pipe(
        map((lists) => lists.filter(({ items }) => items.some(({ symbol }) => isSame(symbol))).map(({ name }) => name)),
        catchError(() => of<string[]>([])),
      ),
    }).pipe(map(({ facts, lists }) => ({ ...stockSubject(pick, facts), watchlists: toPromptText(lists.join(', ')) })));
  }

  /** With the person's ETF types of the ETF, as the ETFs page sends them. */
  private etfRequest(pick: ComparePick): Observable<EtfSubject> {
    return this.etfCatalog.getCatalog(pick.market).pipe(
      map(({ categories, etfs }) => {
        const id = etfs.find(({ symbol }) => symbol.toUpperCase() === pick.id.toUpperCase())?.id;
        const types = id === undefined ? [] : categories.filter(({ etfIds }) => etfIds.includes(id)).map(({ name }) => name);
        return { ...etfSubject(pick), types };
      }),
      catchError(() => of(etfSubject(pick))),
    );
  }

  /** Newer states until no provider is writing. */
  follow(pick: ComparePick): Observable<SideAnalysis> {
    switch (pick.kind) {
      case 'stock':
        return this.stocks.watchPending(stockSubject(pick, null)).pipe(toSide((content) => stockTopics(content, pick.market)));
      case 'etf':
        return this.etfs.watchPending(etfSubject(pick)).pipe(toSide(etfTopics));
      case 'fund':
        return this.fundAnalyses.watchPending('FUND', pick.id).pipe(toSide(fundTopics));
      case 'crypto':
        return this.coinAnalyses.watchPending(coinSubject(pick)).pipe(toSide(cryptoTopics));
    }
  }
}

function toSide<Content>(topicsOf: (content: Content) => Topic[]) {
  return map((state: Analyses<Content>): SideAnalysis => {
    const latest = latestAnalysis(state.analyses);
    return {
      written: latest
        ? { provider: latest.provider, model: latest.model, generatedAt: latest.generatedAt, topics: topicsOf(latest.content) }
        : null,
      isWriting: !!state.pending.length,
      failures: state.failures,
      hasNoProvider: !!state.providers.length && state.providers.every((provider) => !provider.configured),
    };
  });
}

function stockSubject(pick: ComparePick, figures: SideFigures | null): StockSubject {
  return {
    market: pick.market,
    symbol: pick.id,
    name: toPromptText(pick.name),
    sector: toPromptText(figures?.sector),
    industry: toPromptText(figures?.industry),
    watchlists: null,
  };
}

function etfSubject(pick: ComparePick): EtfSubject {
  return { market: pick.market, symbol: pick.id, name: toPromptText(pick.name), types: [] };
}

function coinSubject(pick: ComparePick): CryptoSubject {
  return { kind: 'COIN', name: toPromptText(pick.name) ?? pick.id, symbol: pick.id, symbols: [] };
}

function toCoinPick(coin: CryptoCoin, market: WatchlistMarket): ComparePick {
  return { kind: 'crypto', market, id: coin.symbol, ticker: coin.symbol, name: coin.name || coin.symbol };
}

/** The person's coins whose ticker or name holds the text, those that start with it first. */
function matchingCoins(coins: readonly CryptoCoin[], query: string): CryptoCoin[] {
  const text = query.trim().toLowerCase();
  const startsWith = (coin: CryptoCoin): boolean =>
    coin.symbol.toLowerCase().startsWith(text) || !!coin.name?.toLowerCase().startsWith(text);
  return coins
    .filter((coin) => coin.symbol.toLowerCase().includes(text) || coin.name?.toLowerCase().includes(text))
    .sort((first, second) => Number(startsWith(second)) - Number(startsWith(first)))
    .slice(0, MATCHES);
}
