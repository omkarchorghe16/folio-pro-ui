import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { indiaApiSymbol } from './india-symbol';

/**
 * External research links shown in the description column, one icon each; {symbol} is the row's ticker and {name}
 * its asset name (left out, with its "+", when the row has no name or the name is just the ticker).
 */
export interface ResearchSite {
  /** The site's name: the icon's tooltip and screen-reader text, never drawn beside the icon. */
  name: string;
  urlTemplate: string;
  /** The site's own icon, saved in public/site-icons (relative, so it works under any route). */
  icon: string;
}

const ICONS = 'site-icons/';
const TRADINGVIEW_INDIA: ResearchSite = {
  name: 'TradingView',
  urlTemplate: 'https://in.tradingview.com/symbols/{exchange}-{symbol}/',
  icon: `${ICONS}tradingview.png`,
};
const SCREENER: ResearchSite = {
  name: 'Screener',
  urlTemplate: 'https://www.screener.in/company/{symbol}/consolidated/',
  icon: `${ICONS}screener.png`,
};
const IMAGE_SEARCH: ResearchSite = {
  name: 'Google image search',
  icon: `${ICONS}google.png`,
  urlTemplate: 'https://www.google.com/search?q={symbol}+{name}+business+products+services+images+photos',
};
const INDIA_RESEARCH_SITES: readonly ResearchSite[] = [
  TRADINGVIEW_INDIA,
  SCREENER,
  { name: 'Finology', urlTemplate: 'https://ticker.finology.in/company/{symbol}', icon: `${ICONS}finology.png` },
  IMAGE_SEARCH,
];
/**
 * India ETF rows: ETF Screen in place of Finology, which covers companies only, and Zerodha's ETF page added beside it,
 * before the image search.
 */
const INDIA_ETF_RESEARCH_SITES: readonly ResearchSite[] = [
  TRADINGVIEW_INDIA,
  SCREENER,
  { name: 'ETF Screen', urlTemplate: 'https://etfscreen.in/etf/{symbol}', icon: `${ICONS}etf-screen.png` },
  { name: 'Zerodha', urlTemplate: 'https://zerodha.com/markets/etf/NSE/{symbol}', icon: `${ICONS}zerodha.png` },
  IMAGE_SEARCH,
];
const US_RESEARCH_SITES: readonly ResearchSite[] = [
  { name: 'Yahoo Finance', urlTemplate: 'https://finance.yahoo.com/quote/{symbol}/', icon: `${ICONS}yahoo-finance.png` },
  { name: 'TradingView', urlTemplate: 'https://www.tradingview.com/symbols/{symbol}/', icon: `${ICONS}tradingview.png` },
  { name: 'Finviz', urlTemplate: 'https://finviz.com/stock?t={symbol}&p=d', icon: `${ICONS}finviz.png` },
  {
    name: 'Google Finance',
    urlTemplate: 'https://www.google.com/finance/beta/quote/{symbol}:{exchange}',
    icon: `${ICONS}google-finance.png`,
  },
  IMAGE_SEARCH,
];

/** Google Finance's codes for the exchanges of the US symbol directory. */
const GOOGLE_EXCHANGES: Readonly<Record<string, string>> = {
  NASDAQ: 'NASDAQ',
  NYSE: 'NYSE',
  'NYSE Arca': 'NYSEARCA',
  'NYSE American': 'NYSEAMERICAN',
  'Cboe BZX': 'BATS',
};

/** Research links for a row. India ETFs get ETF Screen instead of Finology and a Zerodha link; everything else is unchanged. */
export function researchSites(market: WatchlistMarket, isEtf: boolean): readonly ResearchSite[] {
  if (market !== 'India') {
    return US_RESEARCH_SITES;
  }
  return isEtf ? INDIA_ETF_RESEARCH_SITES : INDIA_RESEARCH_SITES;
}

/**
 * Research link for a row, using the ticker from the Symbol column (e.g. NVDA, RELIANCE) and, where the template
 * has {name}, the Asset name column (e.g. the IMG search becomes "NVDA NVIDIA Corporation business products …").
 * India tickers lose any .NS/.BO suffix; special characters such as & are URL-encoded. {exchange} is the listing
 * exchange; NSE (India) or NASDAQ (US) is assumed when it is not known.
 */
export function researchUrl(
  market: WatchlistMarket,
  site: ResearchSite,
  item: { symbol: string; name?: string | null },
  exchange?: string | null,
): string {
  const symbol = market === 'India' ? indiaApiSymbol(item.symbol) : item.symbol.trim().toUpperCase();
  const name = item.name?.trim().replace(/\s+/g, ' ') ?? '';
  const url = site.urlTemplate
    .replace('{symbol}', encodeURIComponent(symbol))
    .replace('{exchange}', market === 'India' ? (exchange ?? 'NSE') : (GOOGLE_EXCHANGES[exchange ?? ''] ?? 'NASDAQ'));
  return name && name.toUpperCase() !== symbol ? url.replace('{name}', encodeURIComponent(name)) : url.replace(/\+?\{name\}/, '');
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
