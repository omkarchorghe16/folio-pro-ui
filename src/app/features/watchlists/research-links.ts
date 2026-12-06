import { WatchlistItem, WatchlistMarket } from '../../core/models/wealth.models';
import { indiaApiSymbol } from './profile-values';

/**
 * External research links shown next to "View" in the description column; {symbol} is the row's ticker and {name}
 * its asset name (left out, with its "+", when the row has no name or the name is just the ticker).
 */
export interface ResearchSite {
  label: string;
  name: string;
  urlTemplate: string;
  /** Button colour class (see .tone-* in styles.scss), loosely after each site's own colours. */
  tone: string;
  /** Optional one-letter badge drawn before the label, like a small site logo (India ETF rows). */
  mark?: string;
}
const INDIA_RESEARCH_SITES: readonly ResearchSite[] = [
  { label: 'TV', name: 'TradingView', urlTemplate: 'https://in.tradingview.com/symbols/NSE-{symbol}/', tone: 'tone-teal' },
  { label: 'SC', name: 'Screener', urlTemplate: 'https://www.screener.in/company/{symbol}/consolidated/', tone: 'tone-indigo' },
  { label: 'FIN', name: 'Finology', urlTemplate: 'https://ticker.finology.in/company/{symbol}', tone: 'tone-amber' },
  { label: 'IMG', name: 'Google image search', urlTemplate: 'https://www.google.com/search?q={symbol}+{name}+business+products+services+images+photos', tone: 'tone-pink' },
];
/**
 * India ETF rows: the same links with ETF Screen in place of Finology (FIN), which covers companies only, and Zerodha's
 * ETF page added. Each button carries a letter badge so the five are easy to tell apart.
 */
const INDIA_ETF_MARKS: Record<string, string> = {
  TradingView: 'T', Screener: 'S', 'ETF Screen': 'E', 'Google image search': 'G',
};
const INDIA_ETF_RESEARCH_SITES: readonly ResearchSite[] = [
  ...INDIA_RESEARCH_SITES.map((site) => site.name === 'Finology'
    ? { label: 'ETF', name: 'ETF Screen', urlTemplate: 'https://etfscreen.in/etf/{symbol}', tone: 'tone-purple' }
    : site),
  { label: 'Zerodha', name: 'Zerodha', urlTemplate: 'https://zerodha.com/markets/etf/NSE/{symbol}', tone: 'tone-sky', mark: 'Z' },
].map((site) => ({ ...site, mark: site.mark ?? INDIA_ETF_MARKS[site.name] }))
  // Zerodha sits beside ETF Screen, before the image search.
  .sort((first, second) => Number(first.label === 'IMG') - Number(second.label === 'IMG'));
const US_RESEARCH_SITES: readonly ResearchSite[] = [
  { label: 'Yahoo', name: 'Yahoo Finance', urlTemplate: 'https://finance.yahoo.com/quote/{symbol}/', tone: 'tone-purple' },
  { label: 'TV', name: 'TradingView', urlTemplate: 'https://www.tradingview.com/symbols/NASDAQ-{symbol}/', tone: 'tone-teal' },
  { label: 'Finviz', name: 'Finviz', urlTemplate: 'https://finviz.com/stock?t={symbol}&p=d', tone: 'tone-orange' },
  { label: 'GoogleFin', name: 'Google Finance', urlTemplate: 'https://www.google.com/finance/beta/quote/{symbol}:NASDAQ', tone: 'tone-green' },
  { label: 'IMG', name: 'Google image search', urlTemplate: 'https://www.google.com/search?q={symbol}+{name}+business+products+services+images+photos', tone: 'tone-pink' },
];

/** Research links for a row. India ETFs get ETF Screen instead of Finology (FIN) and a Zerodha link; everything else is unchanged. */
export function researchSites(market: WatchlistMarket, isEtf: boolean): readonly ResearchSite[] {
  if (market !== 'India') {
    return US_RESEARCH_SITES;
  }
  return isEtf ? INDIA_ETF_RESEARCH_SITES : INDIA_RESEARCH_SITES;
}

/**
 * Research link for a row, using the ticker from the Symbol column (e.g. NVDA, RELIANCE) and, where the template
 * has {name}, the Asset name column (e.g. the IMG search becomes "NVDA NVIDIA Corporation business products …").
 * India tickers lose any .NS/.BO suffix; special characters such as & are URL-encoded.
 */
export function researchUrl(market: WatchlistMarket, site: ResearchSite, item: WatchlistItem): string {
  const symbol = market === 'India'
    ? indiaApiSymbol(item.symbol)
    : item.symbol.trim().toUpperCase();
  const name = item.name?.trim().replace(/\s+/g, ' ') ?? '';
  const url = site.urlTemplate.replace('{symbol}', encodeURIComponent(symbol));
  return name && name.toUpperCase() !== symbol
    ? url.replace('{name}', encodeURIComponent(name))
    : url.replace(/\+?\{name\}/, '');
}

/**
 * A company website value as an absolute http(s) URL, or null when it is missing or not a web address. A bare domain such as "apple.com" gets https:// added.
 */
export function websiteUrl(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw === '—') {
    return null;
  }
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}
