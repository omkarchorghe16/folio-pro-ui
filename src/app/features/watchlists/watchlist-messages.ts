import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { WatchlistImportMarket, WatchlistImportResponse } from '../../core/watchlists/watchlist-import.service';

/** The texts shown when a watchlist action finishes or fails. */

export function symbolSearchErrorMessage(error: unknown, market: WatchlistMarket): string {
  const label = market === 'India' ? 'India' : 'US';
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return `Could not reach the market data service (folio-market-feed-svc on port 8082) to search ${label} symbols.`;
    }
    if (error.status === 503) {
      const syncPath = market === 'India' ? '/api/india/nse/sync' : '/api/us/nasdaq/sync';
      return `The ${label} symbol list has not been downloaded yet. Run POST ${syncPath} on folio-market-feed-svc.`;
    }
    return `${label} symbol search failed (HTTP ${error.status}). You can still type a ticker and press Add.`;
  }
  return `${label} symbol search failed. You can still type a ticker and press Add.`;
}

/** For example: "Imported into USA: 1 new watchlist, 1 existing watchlist updated; 3 symbols added, 2 already present, 1 invalid." */
export function importSummaryMessage(response: WatchlistImportResponse, market: WatchlistImportMarket): string {
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const updated = response.watchlistsUpdated ?? 0;
  const skipped = response.itemsSkipped ?? 0;
  const invalid = response.itemsInvalid ?? 0;
  const watchlistParts = [`${plural(response.watchlistsCreated, 'new watchlist')}`];
  if (updated > 0) {
    watchlistParts.push(`${plural(updated, 'existing watchlist')} updated`);
  }
  const symbolParts = [`${plural(response.itemsCreated, 'symbol')} added`];
  if (skipped > 0) {
    symbolParts.push(`${skipped} already present`);
  }
  if (invalid > 0) {
    symbolParts.push(`${invalid} invalid skipped`);
  }
  return `Imported into ${market}: ${watchlistParts.join(', ')}; ${symbolParts.join(', ')}.`;
}

export function importErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error instanceof Error && error.name === 'TimeoutError'
      ? 'The server did not respond within 120 seconds. Check that the backend is running and inspect its logs.'
      : error instanceof Error
        ? error.message
        : 'Unable to import this CSV file.';
  }
  if (error.status === 0) {
    return 'Unable to reach the watchlist service. Check that the backend is running and try again.';
  }
  if (error.status === 413) {
    return 'The CSV file is larger than the 5 MB limit.';
  }
  const payload: unknown = error.error;
  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }
  if (typeof payload === 'object' && payload !== null) {
    const errorPayload = payload as Record<string, unknown>;
    for (const key of ['message', 'error', 'detail', 'title']) {
      const message = errorPayload[key];
      if (typeof message === 'string' && message.trim()) {
        return message;
      }
    }
  }
  if (error.status === 400) {
    return 'The CSV could not be imported. Check the watchlist names, symbols, and CSV format.';
  }
  return `Unable to import this CSV file (HTTP ${error.status}).`;
}

/** Header note naming where the page's data comes from. */
export function marketDataNote(market: WatchlistMarket, tapetideAvailable: boolean | undefined): string {
  if (market === 'US') {
    return 'US data combined from Finnhub and FMP, with Twelve Data and Alpha Vantage as reserve.';
  }
  return tapetideAvailable === false
    ? 'India data combined from Upstox, NSE daily files and saved Tapetide profiles.'
    : 'India data combined from Tapetide, Upstox and NSE daily files.';
}

/**
 * Shown on the India page while the backend has paused Tapetide. Deliberately generic: the provider's own message
 * (plan, quota, links) stays in the status response (`reason`) and is not shown to the user. `refreshDate` is the
 * formatted date it resumes, or undefined when that is not known.
 */
export function tapetidePauseMessage(refreshDate: string | undefined): string {
  return `Company details such as ratios and profiles are showing the last saved values and will refresh ${
    refreshDate === undefined ? 'later' : `after ${refreshDate}`
  }. Add the "Last updated" column (Edit columns) to see the date.`;
}

/** After the star of a watchlist could not be saved. */
export function favoriteWatchlistErrorMessage(error: unknown, name: string): string {
  return error instanceof HttpErrorResponse && error.status !== 0
    ? `Could not update favorite for ${name} (HTTP ${error.status}).`
    : 'Unable to reach the watchlist service. The favorite was not saved.';
}

/** After a stock could not be removed from a list. */
export function removeStockErrorMessage(error: unknown, symbol: string, listName: string): string {
  return error instanceof HttpErrorResponse && error.status === 0
    ? `Could not reach the watchlist service (port 8081). ${symbol} was not removed.`
    : `Removing ${symbol} failed. It is still in ${listName}.`;
}

/** After the saved columns could not be saved. */
export function saveColumnsErrorMessage(error: unknown): string {
  return error instanceof HttpErrorResponse && error.status !== 0
    ? `Could not save columns (HTTP ${error.status}). Please try again.`
    : 'Could not reach the preferences service. Check that the backend on port 8081 is running.';
}

/** After the lists could not be loaded. */
export function loadWatchlistsErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    return error.status === 0
      ? 'Unable to reach the watchlist service. Check that the backend is running.'
      : `Unable to load watchlists (HTTP ${error.status}).`;
  }
  return 'Unable to load watchlists. Please try again.';
}
