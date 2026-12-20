import { WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { IndiaMarketRow } from '../../core/market/india-market.service';
import { UsMarketRow } from '../../core/market/us-market.service';
import { columnValue, formatCell } from '../watchlists/column-values';
import { applyIndiaMarketRow } from '../watchlists/market-data/india-market-data';
import { applyUsMarketRow } from '../watchlists/market-data/us-market-data';
import { WATCHLIST_COLUMNS, WatchlistColumnKey } from '../watchlists/watchlist-columns';

export interface Figure {
  label: string;
  value: string | number;
}

export interface FigureGroup {
  title: string;
  figures: Figure[];
}

export interface PriceRange {
  label: string;
  low: number;
  high: number;
  price: number;
  /** 0 at the low, 100 at the high. */
  percent: number;
}

const GROUPS: readonly { title: string; keys: readonly WatchlistColumnKey[] }[] = [
  { title: 'Trading', keys: ['open', 'previousClose', 'dayHigh', 'dayLow', 'volume', 'averageVolume'] },
  {
    title: 'Valuation',
    keys: ['marketCap', 'peRatio', 'forwardPE', 'eps', 'pegRatio', 'priceToBook', 'priceToSales', 'dividendYield', 'analystTarget'],
  },
  {
    title: 'Quality and growth',
    keys: [
      'roe',
      'roa',
      'grossMargin',
      'operatingMargin',
      'profitMargin',
      'debtToEquity',
      'revenueGrowth',
      'earningsGrowth',
      'freeCashFlow',
    ],
  },
  {
    title: 'Risk and trend',
    keys: ['beta', 'rsi14', 'movingAverage50', 'movingAverage200', 'shortFloat', 'nextEarnings'],
  },
];

/** The stock as a watchlist row, so that it is filled and formatted exactly as on the watchlist pages. */
export function toStockItem(
  market: WatchlistMarket,
  symbol: string,
  name: string,
  row: UsMarketRow | IndiaMarketRow | null,
): WatchlistItem {
  const item: WatchlistItem = { symbol, name };
  if (!row) {
    return item;
  }
  return market === 'India' ? applyIndiaMarketRow(item, row) : applyUsMarketRow(item, row as UsMarketRow);
}

/** The figures that are saved for the stock; a group without any is left out. */
export function figureGroups(item: WatchlistItem, market: WatchlistMarket): FigureGroup[] {
  const currency = market === 'India' ? 'INR' : 'USD';
  return GROUPS.map((group) => ({
    title: group.title,
    figures: group.keys
      .filter((key) => columnValue(item, key) !== '—')
      .map((key) => ({
        label: WATCHLIST_COLUMNS.find((column) => column.key === key)?.label ?? key,
        value: formatCell(item, key, currency),
      })),
  })).filter((group) => group.figures.length);
}

/** Where the price sits in today's range and in the 52-week range, as far as the saved values allow. */
export function priceRanges(item: WatchlistItem): PriceRange[] {
  const price = Number(item.price);
  const ranges: [string, unknown, unknown][] = [
    ['Today', item.metrics?.dayLow, item.metrics?.dayHigh],
    ['52 weeks', item.metrics?.week52Low, item.metrics?.week52High],
  ];
  return ranges.flatMap(([label, lowValue, highValue]) => {
    const low = Number(lowValue);
    const high = Number(highValue);
    if (![price, low, high].every(Number.isFinite) || high <= low) {
      return [];
    }
    return [{ label, low, high, price, percent: Math.max(0, Math.min(100, ((price - low) / (high - low)) * 100)) }];
  });
}
