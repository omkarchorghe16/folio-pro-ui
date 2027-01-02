import { SavedPrice } from '../../core/market/saved-prices.service';
import { Etf, EtfMarket } from '../../core/etf/etf.models';
import { formatDate } from '../../core/preferences/display-format';
import { LandingRow } from '../../shared/components/landing/landing-card.component';
import { formatPercent, formatPrice } from '../ipo/ipo-view';

const MOVERS = 5;

export interface EtfMovers {
  /** The trading day the movers are of; null without prices. */
  day: string | null;
  risers: SavedPrice[];
  fallers: SavedPrice[];
}

/**
 * The largest changes of one trading day: the day most of the prices are of, the newer one when two are as common. Prices
 * of other days are left out, because changes of different days cannot be compared.
 */
export function moversOf(prices: readonly SavedPrice[]): EtfMovers {
  const counts = new Map<string, number>();
  prices.forEach(({ priceDate }) => counts.set(priceDate, (counts.get(priceDate) ?? 0) + 1));
  const day = [...counts].sort(([a, countA], [b, countB]) => countB - countA || b.localeCompare(a))[0]?.[0] ?? null;
  const ofDay = prices.filter((price) => price.priceDate === day);
  const changeOf = (price: SavedPrice) => price.changePercentage ?? 0;
  return {
    day,
    risers: ofDay
      .filter((price) => changeOf(price) > 0)
      .sort((a, b) => changeOf(b) - changeOf(a))
      .slice(0, MOVERS),
    fallers: ofDay
      .filter((price) => changeOf(price) < 0)
      .sort((a, b) => changeOf(a) - changeOf(b))
      .slice(0, MOVERS),
  };
}

export const etfTitle = (etf: Etf): string => (etf.name ? `${etf.symbol} · ${etf.name}` : etf.symbol);

/** An ETF with its last saved price; `withDay` tells the day of that price. */
export function priceRow(etf: Etf, price: SavedPrice | undefined, market: EtfMarket, withDay: boolean): LandingRow {
  const change = price?.changePercentage;
  const day = price && withDay ? `Price of ${formatDate(price.priceDate)}` : '';
  return {
    id: `${etf.id}`,
    title: etf.symbol,
    value: price
      ? [formatPrice(price.price, market === 'India' ? 'INR' : 'USD'), change === undefined ? '' : formatPercent(change)]
          .filter(Boolean)
          .join(' · ')
      : '—',
    trend: change ? (change > 0 ? 'up' : 'down') : null,
    note: [etf.name, day].filter(Boolean).join(' · '),
  };
}
