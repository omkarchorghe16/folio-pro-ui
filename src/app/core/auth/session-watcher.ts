import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { AuthService } from './auth.service';
import { goToSignIn } from './session-ended';

/** A person who has not touched the page for this long is signed out, on the next look or click. */
export const IDLE_LIMIT_MILLISECONDS = 30 * 60_000;
/** After this long without a click or key, the next one first asks the service whether the sign in still stands. */
export const RECHECK_AFTER_MILLISECONDS = 60_000;
/** How often a page left alone looks at its own sign in. */
const WATCH_INTERVAL_MILLISECONDS = 30_000;

/**
 * Watches the sign in of an open page, so that a page left alone never sits there looking alive with a dead session.
 *
 * - Every click, key or touch is noted. After a minute or more without one, the next one first renews the token and asks
 *   folio-accounts-api (`GET /api/v1/accounts/me`) whether the session still stands; a 401 there sends the person to Sign
 *   in with a message (the authInterceptor does that) instead of leaving a button that does nothing.
 * - Coming back to the tab does the same.
 * - Every 30 seconds the page checks its own token and renews it; a renewal that fails ends the session.
 * - After 30 minutes without a click or key the person is signed out (the refresh token is ended at the service).
 *
 * Each tab watches itself: an idle tab signs out without ending the other tabs of the same person.
 */
@Injectable({ providedIn: 'root' })
export class SessionWatcher {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private lastActivity = Date.now();
  private started = false;

  /** Starts watching; calling it again does nothing. */
  start(): void {
    if (this.started || typeof document === 'undefined') {
      return;
    }
    this.started = true;
    for (const type of ['pointerdown', 'keydown', 'touchstart']) {
      document.addEventListener(type, () => this.noteActivity(), { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.noteActivity(false);
      }
    });
    window.addEventListener('focus', () => this.noteActivity(false));
    setInterval(() => this.watch(), WATCH_INTERVAL_MILLISECONDS);
  }

  /** A click, key or touch (`touched`) or a return to the tab, which counts as no touch of the page. */
  noteActivity(touched = true, now = Date.now()): void {
    if (!this.auth.isSignedIn()) {
      this.lastActivity = now;
      return;
    }
    const idle = now - this.lastActivity;
    if (touched) {
      this.lastActivity = now;
    }
    if (idle >= IDLE_LIMIT_MILLISECONDS) {
      this.signOutIdle();
    } else if (idle >= RECHECK_AFTER_MILLISECONDS) {
      this.verify();
    }
  }

  /** The periodic look. */
  watch(now = Date.now()): void {
    if (!this.auth.isSignedIn()) {
      return;
    }
    if (now - this.lastActivity >= IDLE_LIMIT_MILLISECONDS) {
      this.signOutIdle();
      return;
    }
    this.auth.ensureSignedIn().subscribe((isSignedIn) => {
      if (!isSignedIn) {
        goToSignIn(this.router, 'expired');
      }
    });
  }

  private signOutIdle(): void {
    this.auth.endIdle();
    goToSignIn(this.router, 'idle');
  }

  /** Renews the token if it is near its end, then asks the service; a 401 is handled by the authInterceptor. */
  private verify(): void {
    this.auth
      .ensureSignedIn()
      .pipe(
        switchMap((isSignedIn) => {
          if (!isSignedIn) {
            goToSignIn(this.router, 'expired');
            return EMPTY;
          }
          return this.http.get(accountsUrl('/api/v1/accounts/me'));
        }),
        catchError(() => EMPTY),
      )
      .subscribe();
  }
}
