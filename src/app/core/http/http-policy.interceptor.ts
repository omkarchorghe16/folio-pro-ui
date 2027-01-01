import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, catchError, finalize, of, retry, share, tap, throwError, timeout, timer } from 'rxjs';
import { rememberRequestId } from './request-id';

/** A read that takes longer than this is given up (an AI call is a POST and is never timed out here). */
export const READ_TIMEOUT_MS = 45_000;
/** Reads are tried again after these pauses when the service is down or cannot be reached (so at most three tries). */
export const RETRY_DELAYS_MS = [300, 900];
/** How long an answer of a stable read is reused. */
export const STABLE_READ_TTL_MS = 60_000;

/** Reads whose answer changes rarely: feature flags, preferences, the registration lists, website details, and the symbol and sector lists. */
const STABLE_READS = [
  /\/api\/v1\/accounts\/features(\?.*)?$/,
  /\/api\/v1\/accounts\/me\/preferences(\?.*)?$/,
  /\/api\/v1\/registration\/options(\?.*)?$/,
  /\/api\/v1\/site(\?.*)?$/,
  /\/api\/stock-symbols(\/|\?|$)/,
  /\/api\/sectors(\?.*)?$/,
  /\/api\/research\/sectors(\/\d+\/industries)?(\?.*)?$/,
];

interface CachedRead {
  expires: number;
  response: HttpResponse<unknown>;
}

const cache = new Map<string, CachedRead>();
const inFlight = new Map<string, Observable<HttpEvent<unknown>>>();

/** Forgets every kept answer (after a change, or when someone signs out). */
export function clearHttpCache(): void {
  cache.clear();
  inFlight.clear();
}

function isStableRead(request: HttpRequest<unknown>): boolean {
  return request.method === 'GET' && STABLE_READS.some((pattern) => pattern.test(request.urlWithParams));
}

/** Failures worth another try: no answer at all, or a gateway that has no service behind it. */
export function isTemporary(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    error.statusText !== 'Timeout' &&
    (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504)
  );
}

/** Passes a failure on after keeping the request ID the service sent with it. */
function remembering<T>(source: Observable<T>): Observable<T> {
  return source.pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        rememberRequestId(error);
      }
      return throwError(() => error);
    }),
  );
}

/**
 * One place for how every call of the app behaves, after the sign-in interceptor (so the token is in the request):
 *  - a failed call remembers the service's `X-Request-ID`, so the message shown can carry it for the logs;
 *  - a read (GET) is tried again with a short back-off when the service cannot be reached, and given up after 45 seconds;
 *  - the same read asked twice at once is sent once, and a stable read is kept for a minute;
 *  - any change (POST, PUT, PATCH, DELETE) empties what was kept, so a save is never followed by an old answer.
 * Calls that are not reads are never retried or timed out: a repeated POST could act twice, and an AI answer takes minutes.
 */
export const httpPolicyInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.method !== 'GET') {
    // A change may make every read kept before it out of date, so they are forgotten once it ends, whatever the outcome.
    return remembering(next(request)).pipe(finalize(() => clearHttpCache()));
  }

  const key = `${request.urlWithParams}|${request.headers.get('Authorization') ?? ''}`;
  const kept = isStableRead(request) ? cache.get(key) : undefined;
  if (kept && kept.expires > Date.now()) {
    // A copy, so a page that changes what it was given cannot change what the next page is given.
    return of(
      new HttpResponse({
        body: structuredClone(kept.response.body),
        headers: kept.response.headers,
        status: kept.response.status,
        statusText: kept.response.statusText,
        url: kept.response.url ?? undefined,
      }),
    );
  }
  const running = inFlight.get(key);
  if (running) {
    return running;
  }

  const read = remembering(
    next(request).pipe(
      timeout({
        each: READ_TIMEOUT_MS,
        with: () => throwError(() => new HttpErrorResponse({ status: 0, url: request.url, statusText: 'Timeout' })),
      }),
      retry({
        count: RETRY_DELAYS_MS.length,
        delay: (error, attempt) => (isTemporary(error) ? timer(RETRY_DELAYS_MS[attempt - 1]) : throwError(() => error)),
      }),
      tap((event) => {
        if (event instanceof HttpResponse && isStableRead(request)) {
          cache.set(key, { expires: Date.now() + STABLE_READ_TTL_MS, response: event.clone({ body: structuredClone(event.body) }) });
        }
      }),
    ),
  ).pipe(
    finalize(() => inFlight.delete(key)),
    share(),
  );
  inFlight.set(key, read);
  return read;
};
