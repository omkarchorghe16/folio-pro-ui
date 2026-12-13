import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { WatchlistImportMarket, WatchlistImportResponse } from '../../core/watchlists/watchlist-import.service';

/** The texts shown when a watchlist action finishes or fails. */

export function symbolSearchErrorMessage(error: unknown, market: WatchlistMarket): string {
  const label = market === 'India' ? 'NSE' : 'US';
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

export function saveStocksErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const serverMessage = typeof error.error?.message === 'string' ? error.error.message : '';
    if (error.status === 0) {
      return 'Could not reach the watchlist service (folio-portfolio-api on port 8081). Nothing was saved.';
    }
    if (error.status === 400) {
      return `${serverMessage || 'The stocks could not be saved.'} Nothing was saved.`;
    }
    if (error.status === 404) {
      return 'This watchlist was not found for your user. Reload the page and try again.';
    }
    return `Saving failed (HTTP ${error.status}). Nothing was saved.`;
  }
  return 'Saving failed. Nothing was saved.';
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
      : error instanceof Error ? error.message : 'Unable to import this CSV file.';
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
