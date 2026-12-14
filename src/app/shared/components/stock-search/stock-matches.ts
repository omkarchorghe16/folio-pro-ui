export interface StockMatch {
  market: 'us' | 'india';
  symbol: string;
  name: string;
}

/** A directory name without its share class text, such as "NVIDIA Corporation - Common Stock". */
export function companyName(name: string | null | undefined): string {
  return (name ?? '').split(' - ')[0].trim();
}

/** US and India matches as one list: exact tickers first, then tickers and names that start with the text. */
export function rankMatches(query: string, matches: readonly StockMatch[], limit = 12): StockMatch[] {
  const text = query.trim().toUpperCase();
  const rank = (match: StockMatch): number => {
    if (match.symbol.toUpperCase() === text) {
      return 0;
    }
    if (match.symbol.toUpperCase().startsWith(text)) {
      return 1;
    }
    return match.name.toUpperCase().startsWith(text) ? 2 : 3;
  };
  return [...matches].sort((first, second) => rank(first) - rank(second)).slice(0, limit);
}
