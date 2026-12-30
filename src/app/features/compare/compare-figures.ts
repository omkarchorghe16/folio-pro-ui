import { IndiaMarketRow } from '../../core/market/india-market.service';
import { UsMarketRow } from '../../core/market/us-market.service';
import { MfFundDetail } from '../../core/mutual-funds/mutual-fund.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { formatDate, numberLocale } from '../../core/preferences/display-format';
import { crore, figure, percent, rupees } from '../mutual-funds/mf-view';
import { toStockItem } from '../stock-page/stock-view';
import { columnValue, formatCell } from '../watchlists/column-values';
import { WATCHLIST_COLUMNS, WatchlistColumnKey } from '../watchlists/watchlist-columns';
import { BetterWhen } from './compare-labels';
import { Fact, Topic, texts } from './compare-topics';

/** The saved market values worth comparing, with the good end where there is a clear one. */
const MARKET_COLUMNS: readonly (readonly [WatchlistColumnKey, BetterWhen?])[] = [
  ['priceAsOf'],
  ['marketCap'],
  ['peRatio'],
  ['forwardPE'],
  ['pegRatio'],
  ['priceToBook'],
  ['eps'],
  ['dividendYield'],
  ['roe', 'higher'],
  ['roce', 'higher'],
  ['roa', 'higher'],
  ['grossMargin', 'higher'],
  ['operatingMargin', 'higher'],
  ['profitMargin', 'higher'],
  ['revenueGrowth', 'higher'],
  ['earningsGrowth', 'higher'],
  ['debtToEquity', 'lower'],
  ['beta'],
  ['averageVolume'],
];

/** The saved market values of a stock or an ETF; no topic when the market data service has none. */
export function marketTopics(market: WatchlistMarket, symbol: string, row: UsMarketRow | IndiaMarketRow | null): Topic[] {
  const item = toStockItem(market, symbol, symbol, row);
  const isIndia = market === 'India';
  const money = (value: unknown): string =>
    typeof value === 'number'
      ? `${isIndia ? '₹' : '$'}${new Intl.NumberFormat(numberLocale(isIndia), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`
      : '—';
  const facts: Fact[] = [
    { key: 'price', label: 'Price', value: money(item.price) },
    {
      key: 'change',
      label: 'Change today',
      value: item.change === undefined ? '—' : `${item.change > 0 ? '+' : ''}${item.change.toFixed(2)}%`,
    },
    { key: 'low52', label: '52-week low', value: money(item.metrics?.['week52Low']) },
    { key: 'high52', label: '52-week high', value: money(item.metrics?.['week52High']) },
    ...MARKET_COLUMNS.map(([key, better]): Fact => {
      const raw = columnValue(item, key);
      return {
        key,
        label: WATCHLIST_COLUMNS.find((column) => column.key === key)?.label ?? key,
        value: String(formatCell(item, key, isIndia ? 'INR' : 'USD')),
        amount: typeof raw === 'number' ? raw : null,
        better,
      };
    }),
  ].filter((fact) => fact.value !== '—');
  return facts.length ? [{ id: 'figures', title: 'Latest figures', facts }] : [];
}

/** The catalog's own figures of a fund's Direct Growth plan. */
export function fundFigureTopics(fund: MfFundDetail): Topic[] {
  const r = fund.returns;
  const fact = (label: string, amount: number | null, format: (value: number | null) => string, better?: BetterWhen): Fact => ({
    key: label,
    label,
    value: format(amount),
    amount,
    better,
  });
  const word = (label: string, value: string | null): Fact => ({ key: label, label, value: value || '—' });
  const shown = (facts: Fact[]): Fact[] => facts.filter((item) => item.value !== '—');
  return [
    {
      id: 'figures',
      title: 'Latest figures',
      facts: shown([
        fact('NAV', fund.nav, rupees),
        word('NAV date', fund.navDate ? formatDate(fund.navDate) : null),
        word('Category', fund.category.name),
        word('Fund house', fund.amc.name),
        fact('Fund size', fund.aumCrore, crore),
        fact('Expense ratio', fund.expenseRatio, percent, 'lower'),
        fact('Portfolio turnover', fund.portfolioTurnover, percent),
        word('Benchmark', fund.benchmarkName ?? fund.benchmark),
        word('Risk', fund.risk),
        fact('Rating (of 5)', fund.rating || null, figure, 'higher'),
        word('Started', fund.launchDate ? formatDate(fund.launchDate) : null),
        fact('Smallest SIP', fund.minSip, rupees),
        fact('Smallest lump sum', fund.minLumpsum, rupees),
        word('Exit load', fund.exitLoad),
        word('Lock-in', fund.lockIn),
      ]),
    },
    {
      id: 'fund-returns',
      title: 'Returns (more than a year: per year)',
      facts: shown([
        fact('1 month', r.return1m, percent, 'higher'),
        fact('3 months', r.return3m, percent, 'higher'),
        fact('6 months', r.return6m, percent, 'higher'),
        fact('1 year', r.return1y, percent, 'higher'),
        fact('3 years', r.return3y, percent, 'higher'),
        fact('5 years', r.return5y, percent, 'higher'),
        fact('10 years', r.return10y, percent, 'higher'),
        fact('Since the start', r.sinceLaunch, percent),
      ]),
    },
    {
      id: 'fund-ratios',
      title: 'Risk ratios',
      facts: shown([
        fact('Sharpe ratio', r.sharpeRatio, figure, 'higher'),
        fact('Sortino ratio', r.sortinoRatio, figure, 'higher'),
        fact('Alpha', r.alpha, figure, 'higher'),
        fact('Beta', r.beta, figure),
        fact('Standard deviation', r.standardDeviation, figure),
      ]),
    },
    {
      id: 'fund-holdings',
      title: 'Largest holdings',
      facts: [...fund.holdings]
        .sort((first, second) => (second.weightPercent ?? 0) - (first.weightPercent ?? 0))
        .slice(0, 10)
        .map((item) => fact(item.companyName, item.weightPercent, percent)),
      texts: texts(fund.portfolioDate && `Holdings as of ${formatDate(fund.portfolioDate)}.`),
    },
    { id: 'fund-sectors', title: 'Sector split', facts: fund.sectorAllocation.map((item) => fact(item.name, item.percent, percent)) },
    { id: 'fund-assets', title: 'Asset split', facts: fund.assetAllocation.map((item) => fact(item.name, item.percent, percent)) },
  ];
}
