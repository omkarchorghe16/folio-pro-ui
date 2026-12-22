import { HttpErrorResponse } from '@angular/common/http';
import { referenceNote } from './request-id';
import { problemText } from './problem-text';

/**
 * Error body of the APIs: an RFC 9457 problem (`detail` is the text) that also carries `message` (the same text) and
 * `details`, which maps field names to validation messages.
 */
interface ApiError {
  message?: string;
  detail?: string;
  details?: Record<string, string>;
}

/** User-facing text for a failed folio-portfolio-api call: the API's own message for 4xx, else the fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return `${fallback} The portfolio service (port 8081) is not reachable.`;
  }
  if (error.status >= 400 && error.status < 500) {
    const body = error.error as ApiError | null;
    const detail = Object.entries(body?.details ?? {})[0];
    const message = detail ? `${detail[0]} ${detail[1]}` : problemText(error);
    return message ? `${fallback} ${message}.` : fallback;
  }
  return `${fallback}${referenceNote(error)}`;
}
