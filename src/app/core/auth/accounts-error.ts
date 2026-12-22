import { HttpErrorResponse } from '@angular/common/http';
import { referenceNote } from '../http/request-id';
import { problemText } from '../http/problem-text';

/** An RFC 9457 problem: `detail` is the text, `message` repeats it, `details` maps field names to messages. */
interface AccountsApiError {
  message?: string;
  detail?: string;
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
    // The service says how long to wait for a per-address limit, and the lock of a name has its own wording.
    const stated = problemText(error);
    if (stated) {
      return stated;
    }
    const seconds = Number(error.headers.get('Retry-After'));
    const wait = seconds > 0 ? ` Try again in ${Math.ceil(seconds / 60)} minute(s).` : '';
    return `Too many failed attempts.${wait}`;
  }
  const message = problemText(error);
  return error.status >= 400 && error.status < 500 && message ? message : `${fallback}${referenceNote(error)}`;
}
