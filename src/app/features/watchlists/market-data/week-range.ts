import { WatchlistItem } from '../../../core/portfolio/wealth.models';
import { toSortableNumber } from './profile-values';

/** Where the price sits between the 52-week low and high. */
export interface WeekRange {
  low: number;
  high: number;
  price: number;
  /** 0 at the low, 100 at the high; a price outside the range is held at the nearest end. */
  percent: number;
  /** The same facts as text, for the tooltip and screen readers. */
  description: string;
}

/** The 52-week range of a row, or null when the low, the high or the price is missing or the range is empty. */
export function weekRange(item: WatchlistItem): WeekRange | null {
  const low = toNumber(item.metrics?.week52Low);
  const high = toNumber(item.metrics?.week52High);
  const price = toNumber(item.price);
  if (low === null || high === null || price === null || high <= low) {
    return null;
  }
  const percent = Math.max(0, Math.min(100, ((price - low) / (high - low)) * 100));
  return {
    low,
    high,
    price,
    percent,
    description:
      `52-week range: low ${low.toFixed(2)}, price ${price.toFixed(2)}, high ${high.toFixed(2)}; ` +
      `${Math.round(percent)}% of the way from the low to the high.`,
  };
}

function toNumber(value: string | number | undefined): number | null {
  return value === undefined ? null : toSortableNumber(value);
}
