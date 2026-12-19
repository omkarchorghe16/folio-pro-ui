import { HttpErrorResponse } from '@angular/common/http';

interface AccountsApiError {
  message?: string;
  details?: Record<string, string>;
}

/** The field messages of a 400 or 409 answer of folio-accounts-api; empty for any other failure. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof HttpErrorResponse) || (error.status !== 400 && error.status !== 409)) {
    return {};
  }
  return (error.error as AccountsApiError | null)?.details ?? {};
}

/** Text for the user: the service's own message for a refused request, else the fallback. */
export function accountsErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504) {
    return `${fallback} The accounts service (port 8083) is not reachable.`;
  }
  if (error.status === 429) {
    const seconds = Number(error.headers.get('Retry-After'));
    const wait = seconds > 0 ? ` Try again in ${Math.ceil(seconds / 60)} minute(s).` : '';
    return `Too many failed attempts.${wait}`;
  }
  const message = (error.error as AccountsApiError | null)?.message;
  return error.status >= 400 && error.status < 500 && message ? message : fallback;
}
