import { SavedPrice } from '../../core/market/saved-prices.service';
import { Etf } from '../../core/etf/etf.models';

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
