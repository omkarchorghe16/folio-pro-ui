import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { AuthService } from './auth.service';
import { SESSION_CHANNEL } from './session-channel';
import { goToSignIn, leaveEndedPage } from './session-ended';

/** A person who has not touched the page for this long is signed out, on the next look or click. */
export const IDLE_LIMIT_MILLISECONDS = 30 * 60_000;
/** How long before that the person is asked whether to continue. */
export const WARNING_MILLISECONDS = 2 * 60_000;
/** After this long without a click or key, the next one first asks the service whether the sign in still stands. */
export const RECHECK_AFTER_MILLISECONDS = 60_000;
/** How often a page left alone looks at its own sign in. */
const WATCH_INTERVAL_MILLISECONDS = 30_000;
/** The other tabs hear of clicks at most this often. */
const TELL_TABS_EVERY_MILLISECONDS = 10_000;

/**
 * Watches the sign in of an open page, so that a page left alone never sits there looking alive with a dead session.
 *
 * - Every click, key or touch is noted. After a minute or more without one, the next one first renews the token and asks
 *   folio-accounts-api (`GET /api/v1/accounts/me`) whether the session still stands; a 401 there sends the person to Sign
 *   in with a message (the authInterceptor does that) instead of leaving a button that does nothing.
 * - Coming back to the tab does the same.
 * - Every 30 seconds the page checks its own token and renews it; a renewal that fails ends the session.
 * - After 28 minutes without a click or key a popup (`SessionWarningComponent`) asks whether to continue, and counts down.
 *   Only its buttons count then. Without an answer the person is signed out at 30 minutes (the refresh token is ended).
 *
 * - A page that lost its session in any other way (signed out in another tab, a renewal that failed) goes to Sign in at once;
 *   the next click and the periodic look check it again.
 *
 * The tabs tell each other about clicks, so a tab in the background never signs out a person who works in another one.
 */
@Injectable({ providedIn: 'root' })
export class SessionWatcher {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly channel = inject(SESSION_CHANNEL);
  private lastActivity = Date.now();
  private toldTabsAt = 0;
  private countdown: ReturnType<typeof setInterval> | undefined;
  private readonly left = signal<number | null>(null);
  /** The seconds left before the idle sign out while the popup asks, else null. */
  readonly secondsLeft = this.left.asReadonly();
  private started = false;

  constructor() {
    effect(() => {
      if (!this.auth.isSignedIn()) {
        untracked(() => this.closeWarning());
        untracked(() => leaveEndedPage(this.router));
      }
    });
  }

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
    this.channel?.listen((message) => {
      if (message.type === 'activity' && message.at > this.lastActivity) {
        this.lastActivity = message.at;
        this.closeWarning();
      }
    });
  }

  /** The person answered the popup with Continue. */
  stay(now = Date.now()): void {
    this.closeWarning();
    if (now - this.lastActivity >= IDLE_LIMIT_MILLISECONDS) {
      this.signOutIdle();
      return;
    }
    this.touch(now, true);
    this.verify();
  }

  /** A click, key or touch (`touched`) or a return to the tab, which counts as no touch of the page. */
  noteActivity(touched = true, now = Date.now()): void {
    if (!this.auth.isSignedIn()) {
      this.lastActivity = now;
      leaveEndedPage(this.router);
      return;
    }
    const idle = now - this.lastActivity;
    if (touched && this.left() === null && idle < IDLE_LIMIT_MILLISECONDS) {
      this.touch(now);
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
      leaveEndedPage(this.router);
      return;
    }
    const left = IDLE_LIMIT_MILLISECONDS - (now - this.lastActivity);
    if (left <= 0) {
      this.signOutIdle();
      return;
    }
    if (left <= WARNING_MILLISECONDS) {
      this.warn(left);
    }
    this.auth
      .ensureSignedIn()
      .pipe(catchError(() => EMPTY)) // The service cannot be reached: the next look tries again.
      .subscribe((isSignedIn) => {
        if (!isSignedIn) {
          goToSignIn(this.router, 'expired');
        }
      });
  }

  private touch(now: number, tellNow = false): void {
    this.lastActivity = now;
    if (tellNow || now - this.toldTabsAt >= TELL_TABS_EVERY_MILLISECONDS) {
      this.toldTabsAt = now;
      this.channel?.post({ type: 'activity', at: now });
    }
  }

  private warn(left: number): void {
    this.left.set(Math.ceil(left / 1000));
    // Worked out from the clock each time: a tab in the background, or a sleeping computer, skips ticks.
    this.countdown ??= setInterval(() => {
      const rest = IDLE_LIMIT_MILLISECONDS - (Date.now() - this.lastActivity);
      if (rest <= 0) {
        this.signOutIdle();
      } else {
        this.left.set(Math.ceil(rest / 1000));
      }
    }, 1_000);
  }

  private closeWarning(): void {
    clearInterval(this.countdown);
    this.countdown = undefined;
    this.left.set(null);
  }

  private signOutIdle(): void {
    this.closeWarning();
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
