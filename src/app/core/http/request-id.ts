import { HttpErrorResponse } from '@angular/common/http';

const ids = new WeakMap<object, string>();

/** Keeps the `X-Request-ID` of a failed answer, which every service puts in its logs, so a message can name it. */
export function rememberRequestId(error: HttpErrorResponse): void {
  const id = error.headers?.get('X-Request-ID');
  if (id) {
    ids.set(error, id);
  }
}

/** The request ID of a failed call, or undefined when the service sent none (or the call never reached it). */
export function requestIdOf(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null ? ids.get(error) : undefined;
}

/** ` Reference: abc123.` for a failure of the service itself (5xx) that has an ID, else an empty string. */
export function referenceNote(error: unknown): string {
  const id = requestIdOf(error);
  return id && error instanceof HttpErrorResponse && error.status >= 500 ? ` Reference: ${id}.` : '';
}
