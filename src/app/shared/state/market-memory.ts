/**
 * The US or India choice a person last made on each page that has one (Sectors, IPO, ETFs, Stock screener, Watchlists), kept
 * in `sessionStorage`: a reload or a return to the page opens the market they were working on, not the Settings default.
 * It ends with the tab and at sign out. A page asks `lastMarket` for where to start and tells `rememberMarket` about each
 * change; the Settings default market only applies the first time in a session.
 */
const PREFIX = 'folio-market:';

export type RememberedMarket = 'US' | 'INDIA';

/** The market last chosen on the page, or null when none was chosen in this session. */
export function rememberedMarket(page: string): RememberedMarket | null {
  try {
    const value = sessionStorage.getItem(PREFIX + page);
    return value === 'US' || value === 'INDIA' ? value : null;
  } catch {
    return null;
  }
}

/** Remembers a choice, written as the page spells it (`US`, `INDIA` or `India`). */
export function rememberMarket(page: string, market: string): void {
  try {
    sessionStorage.setItem(PREFIX + page, market.toUpperCase());
  } catch {
    /* private mode: the choice lasts until the page closes */
  }
}

/**
 * Where a page starts: the market last chosen on it, else `fallback` (the Settings default). `india` is the page's own
 * spelling of India, so the answer can be used as the page's market as it is.
 */
export function lastMarket<M extends string>(page: string, fallback: M, india: M): M {
  const remembered = rememberedMarket(page);
  if (!remembered) {
    return fallback;
  }
  return (remembered === 'US' ? 'US' : india) as M;
}

/** Forgets every remembered choice, at sign out. */
export function forgetMarkets(): void {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {
    /* nothing was stored */
  }
}
