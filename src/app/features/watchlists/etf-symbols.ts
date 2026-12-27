import { WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { indiaApiSymbol } from '../../shared/utils/india-symbol';

/**
 * Fallback for India tickers missing from NSE's ETF list (old or renamed symbols): ends in ETF or BEES, or starts
 * with SETF (AXISBNKETF, NIFTYBEES, SETFGOLD). Anchored so stocks such as JETFREIGHT are not caught.
 */
const INDIA_ETF_SYMBOL_PATTERN = /(ETF|BEES)$|^SETF/;

/** The ETF tickers each market's symbol list names. */
export interface EtfSymbolSets {
  /** Bare NSE symbols of every listed ETF. */
  india: ReadonlySet<string>;
  /** US ETF tickers, with '.' and '-' class separators both stored. */
  us: ReadonlySet<string>;
}

/**
 * True for ETFs. India: NSE's ETF list, a Tapetide stock type of ETF, or (for tickers NSE no longer lists) an
 * ETF-style ticker name. US: the Nasdaq Trader ETF list or FMP's isEtf flag (shown as Asset type ETF).
 */
export function isEtf(market: WatchlistMarket, item: WatchlistItem, sets: EtfSymbolSets): boolean {
  if (market !== 'India') {
    return sets.us.has(item.symbol.toUpperCase()) || item.assetType?.toUpperCase() === 'ETF';
  }
  const symbol = indiaApiSymbol(item.symbol);
  return sets.india.has(symbol) || item.assetType?.toUpperCase() === 'ETF' || INDIA_ETF_SYMBOL_PATTERN.test(symbol);
}

/** What a market's symbol list says: the ETF tickers, and the listing exchange of every ticker (the research links need it). */
export function listingsOf(symbols: readonly { symbol: string; name: string | null; type: string; exchange?: string | null }[]): {
  etfs: Set<string>;
  exchanges: Map<string, string>;
} {
  // The US directory writes share classes as BRK.B; watchlists may hold BRK-B, so keep both spellings.
  const listed = symbols.flatMap((found) => {
    const symbol = found.symbol.toUpperCase();
    return [...new Set([symbol, symbol.replace(/\./g, '-')])].map((spelling) => ({ ...found, symbol: spelling }));
  });
  return {
    etfs: new Set(listed.filter((found) => found.type === 'ETF').map((found) => found.symbol)),
    exchanges: new Map(listed.flatMap((found): [string, string][] => (found.exchange ? [[found.symbol, found.exchange]] : []))),
  };
}
