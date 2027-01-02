import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { indiaApiSymbol } from './india-symbol';

/**
 * External research links shown in the description column, one icon each; {symbol} is the row's ticker and {name}
 * its asset name (left out, with its "+", when the row has no name or the name is just the ticker).
 */
export interface ResearchSite {
  /** The website in the key of its switch (see {@link linkSwitch}). */
  id: string;
  /** The site's name: the icon's tooltip and screen-reader text, never drawn beside the icon. */
  name: string;
  urlTemplate: string;
  /** The site's own icon, saved in public/site-icons (relative, so it works under any route). */
  icon: string;
}

const ICONS = 'site-icons/';
const TRADINGVIEW_INDIA: ResearchSite = {
  id: 'tradingview',
  name: 'TradingView',
  urlTemplate: 'https://in.tradingview.com/symbols/{exchange}-{symbol}/',
  icon: `${ICONS}tradingview.png`,
};
const SCREENER: ResearchSite = {
  id: 'screener',
  name: 'Screener',
  urlTemplate: 'https://www.screener.in/company/{symbol}/consolidated/',
  icon: `${ICONS}screener.png`,
};
const IMAGE_SEARCH: ResearchSite = {
  id: 'google-images',
  name: 'Google image search',
  icon: `${ICONS}google.png`,
  urlTemplate: 'https://www.google.com/search?q={symbol}+{name}+business+products+services+images+photos',
};
const INDIA_RESEARCH_SITES: readonly ResearchSite[] = [
  TRADINGVIEW_INDIA,
  SCREENER,
  { id: 'finology', name: 'Finology', urlTemplate: 'https://ticker.finology.in/company/{symbol}', icon: `${ICONS}finology.png` },
  IMAGE_SEARCH,
];
/**
 * India ETF rows: ETF Screen in place of Finology, which covers companies only, and Zerodha's ETF page added beside it,
 * before the image search.
 */
const INDIA_ETF_RESEARCH_SITES: readonly ResearchSite[] = [
  TRADINGVIEW_INDIA,
  SCREENER,
  { id: 'etf-screen', name: 'ETF Screen', urlTemplate: 'https://etfscreen.in/etf/{symbol}', icon: `${ICONS}etf-screen.png` },
  { id: 'zerodha', name: 'Zerodha', urlTemplate: 'https://zerodha.com/markets/etf/NSE/{symbol}', icon: `${ICONS}zerodha.png` },
  IMAGE_SEARCH,
];
const US_RESEARCH_SITES: readonly ResearchSite[] = [
  {
    id: 'yahoo-finance',
    name: 'Yahoo Finance',
    urlTemplate: 'https://finance.yahoo.com/quote/{symbol}/',
    icon: `${ICONS}yahoo-finance.png`,
  },
  { id: 'tradingview', name: 'TradingView', urlTemplate: 'https://www.tradingview.com/symbols/{symbol}/', icon: `${ICONS}tradingview.png` },
  { id: 'finviz', name: 'Finviz', urlTemplate: 'https://finviz.com/stock?t={symbol}&p=d', icon: `${ICONS}finviz.png` },
  {
    id: 'google-finance',
    name: 'Google Finance',
    urlTemplate: 'https://www.google.com/finance/beta/quote/{symbol}:{exchange}',
    icon: `${ICONS}google-finance.png`,
  },
  IMAGE_SEARCH,
];

/**
 * Mutual funds: {slug} is the fund's page name on Groww, which 5paisa and ClearTax mostly share, and {isin} its official id.
 * 5paisa and ClearTax do not have every fund.
 */
const FUND_RESEARCH_SITES: readonly ResearchSite[] = [
  { id: 'groww', name: 'Groww', urlTemplate: 'https://groww.in/mutual-funds/{slug}', icon: `${ICONS}groww.png` },
  { id: 'zerodha', name: 'Zerodha Coin', urlTemplate: 'https://coin.zerodha.com/mf/fund/{isin}', icon: `${ICONS}zerodha.png` },
  { id: '5paisa', name: '5paisa', urlTemplate: 'https://www.5paisa.com/mutual-funds/{slug}', icon: `${ICONS}5paisa.png` },
  {
    id: 'cleartax',
    name: 'ClearTax',
    urlTemplate: 'https://cleartax.in/mutual-funds/fund/{slug}/{isin}',
    icon: `${ICONS}cleartax.png`,
  },
];

/** The websites of one kind of asset. Its key is part of the switches' keys, which folio-accounts-api saves (V21, V22). */
export interface ResearchGroup {
  key: 'us' | 'us-etf' | 'india-stock' | 'india-etf' | 'fund' | 'ipo';
  title: string;
  sites: readonly ResearchSite[];
}

const US_STOCK_GROUP: ResearchGroup = { key: 'us', title: 'US stocks', sites: US_RESEARCH_SITES };
const US_ETF_GROUP: ResearchGroup = { key: 'us-etf', title: 'US ETFs', sites: US_RESEARCH_SITES };
const INDIA_STOCK_GROUP: ResearchGroup = { key: 'india-stock', title: 'India stocks', sites: INDIA_RESEARCH_SITES };
const INDIA_ETF_GROUP: ResearchGroup = { key: 'india-etf', title: 'India ETFs', sites: INDIA_ETF_RESEARCH_SITES };
export const FUND_GROUP: ResearchGroup = { key: 'fund', title: 'Mutual funds', sites: FUND_RESEARCH_SITES };

/** The Google searches about an IPO, one for each market. The filings and the prospectus are documents, without a switch. */
export const IPO_GROUP: ResearchGroup = {
  key: 'ipo',
  title: 'IPO',
  sites: [
    {
      id: 'us-google',
      name: 'Google search, US IPOs',
      urlTemplate: 'https://www.google.com/search?q={name}+IPO+prospectus+review',
      icon: `${ICONS}google.png`,
    },
    {
      id: 'india-google',
      name: 'Google search, India IPOs',
      urlTemplate: 'https://www.google.com/search?q={name}+IPO+review+GMP+subscription',
      icon: `${ICONS}google.png`,
    },
  ],
};

/** Every group, in the order of Admin > Page and website access. */
export const RESEARCH_GROUPS: readonly ResearchGroup[] = [
  US_STOCK_GROUP,
  INDIA_STOCK_GROUP,
  US_ETF_GROUP,
  INDIA_ETF_GROUP,
  FUND_GROUP,
  IPO_GROUP,
];

/** The key of the switch that shows or hides one website of a group, for example link-fund-groww. */
export function linkSwitch(group: ResearchGroup, site: ResearchSite): string {
  return `link-${group.key}-${site.id}`;
}

/** Google Finance's codes for the exchanges of the US symbol directory. */
const GOOGLE_EXCHANGES: Readonly<Record<string, string>> = {
  NASDAQ: 'NASDAQ',
  NYSE: 'NYSE',
  'NYSE Arca': 'NYSEARCA',
  'NYSE American': 'NYSEAMERICAN',
  'Cboe BZX': 'BATS',
};

/** The websites for a row. India ETFs get ETF Screen instead of Finology and a Zerodha link. */
export function researchGroup(market: WatchlistMarket, isEtf: boolean): ResearchGroup {
  if (market !== 'India') {
    return isEtf ? US_ETF_GROUP : US_STOCK_GROUP;
  }
  return isEtf ? INDIA_ETF_GROUP : INDIA_STOCK_GROUP;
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

/** What the websites know a fund by. */
export interface FundIds {
  slug: string | null;
  isin: string | null;
}

/** A fund's page on a website, or null when the fund lacks the id that the address needs. */
export function fundResearchUrl(site: ResearchSite, { slug, isin }: FundIds): string | null {
  if ((site.urlTemplate.includes('{slug}') && !slug) || (site.urlTemplate.includes('{isin}') && !isin)) {
    return null;
  }
  return site.urlTemplate.replace('{slug}', encodeURIComponent(slug ?? '')).replace('{isin}', encodeURIComponent(isin ?? ''));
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
