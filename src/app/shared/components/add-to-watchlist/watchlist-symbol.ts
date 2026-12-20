import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { indiaApiSymbol } from '../../utils/india-symbol';

/** What the watchlist service accepts as a symbol. */
const SYMBOL_PATTERN = /^[A-Z0-9.&$-]{1,15}$/;

/**
 * The ticker as watchlists store it, without an exchange prefix such as "NSE:" that a provider may write. Null when it
 * is not a symbol that can be saved.
 */
export function watchlistSymbol(market: WatchlistMarket, text: string | null | undefined): string | null {
  const bare = (text ?? '')
    .trim()
    .toUpperCase()
    .replace(/^(NSE|BSE|NYSE|NASDAQ):\s*/, '');
  const symbol = market === 'India' ? indiaApiSymbol(bare) : bare;
  return SYMBOL_PATTERN.test(symbol) ? symbol : null;
}
