import { HttpErrorResponse } from '@angular/common/http';
import { problemText } from '../http/problem-text';

/** What to show when saving stocks to a watchlist fails. */
export function saveStocksErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const serverMessage = problemText(error) ?? '';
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
