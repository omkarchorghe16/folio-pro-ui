import { WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { StockSubject } from '../../core/watchlists/stock-analysis.models';
import { indiaApiSymbol } from '../../shared/utils/india-symbol';
import { toPromptText } from '../../shared/utils/prompt-text';

/** What the AI analysis popup is opened for: the ticker as the service spells it, and the text the prompt gets. */
export function analysisSubject(market: WatchlistMarket, item: WatchlistItem, watchlists: readonly string[] = []): StockSubject {
  return {
    market,
    symbol: analysisSymbol(market, item),
    name: toPromptText(item.name),
    sector: toPromptText(item.sector),
    industry: toPromptText(item.profileData?.['industry']),
    watchlists: toPromptText(watchlists.join(', ')),
  };
}

export function analysisSymbol(market: WatchlistMarket, item: WatchlistItem): string {
  return market === 'India' ? indiaApiSymbol(item.symbol) : item.symbol.trim().toUpperCase();
}
