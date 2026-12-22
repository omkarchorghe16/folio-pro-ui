import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subject, catchError, defer, finalize, map, of, race, shareReplay, take, tap, timer } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { forgetMarkets } from '../../shared/state/market-memory';
import { AuthSession, TokenResponse } from './auth.models';
import { SESSION_CHANNEL, SessionMessage } from './session-channel';

const STORAGE_KEY = 'folio-session';
/** A token this close to its end is renewed before it is used. */
const RENEW_MARGIN_MILLISECONDS = 30_000;
/** How long a tab with no session waits for another tab to hand one over. */
const BORROW_WAIT_MILLISECONDS = 600;

/**
 * Who is signed in. The session is kept in sessionStorage, so a reload keeps it and closing the tab ends it. Signing in
 * with an address that has no "@" is the placeholder admin sign in.
 *
 * sessionStorage belongs to one tab, so a link opened in a new tab (a company name in an AI answer) starts signed out.
 * That tab asks the other tabs of the app over a same-origin `BroadcastChannel` and a signed-in tab answers with a live
 * access token. The refresh token never leaves the tab that signed in (it works once, so two tabs sharing it would sign
 * each other out); the new tab asks again when its access token runs out, and signs out when nobody answers. Nothing is
 * written to localStorage.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<AuthSession | null>(readStoredSession());

  private renewal: Observable<boolean> | null = null;
  private borrowing: Observable<boolean> | null = null;
  private readonly channel = inject(SESSION_CHANNEL);
  private readonly offered = new Subject<void>();
  readonly session = this.current.asReadonly();
  readonly isSignedIn = computed(() => this.current() !== null);
  readonly isAdmin = computed(() => this.current()?.role === 'ADMIN');
  /** True after an admin gave the person a temporary password, until they choose their own. */
  readonly mustChangePassword = computed(() => this.current()?.mustChangePassword === true);

  constructor() {
    this.channel?.listen((message) => this.hear(message));
  }

  /** The access token to send, or null when nobody is signed in. */
  accessToken(): string | null {
    return this.current()?.accessToken ?? null;
  }

  login(identifier: string, password: string): Observable<AuthSession> {
    const name = identifier.trim();
    const call = name.includes('@')
      ? this.http.post<TokenResponse>(accountsUrl('/api/v1/auth/login'), { email: name, password })
      : this.http.post<TokenResponse>(accountsUrl('/api/v1/auth/admin/login'), { username: name, password });
    return call.pipe(map((tokens) => this.start(tokens)));
  }

  /**
   * True when the person is signed in with a token that works now: a token near its end is swapped first. False (and the
   * session is dropped) when it cannot be renewed.
   */
  ensureSignedIn(): Observable<boolean> {
    const session = this.current();
    if (!session) {
      return this.borrow();
    }
    if (session.expiresAt - Date.now() > RENEW_MARGIN_MILLISECONDS) {
      return of(true);
    }
    if (session.borrowed) {
      return this.borrow();
    }
    if (!session.refreshToken) {
      this.clear();
      return of(false);
    }
    // Calls made together share one renewal: a refresh token works once, so a second renewal would fail and sign out.
    this.renewal ??= this.http.post<TokenResponse>(accountsUrl('/api/v1/auth/refresh'), { refreshToken: session.refreshToken }).pipe(
      tap((tokens) => this.start(tokens)),
      map(() => true),
      catchError(() => {
        this.clear();
        return of(false);
      }),
      finalize(() => (this.renewal = null)),
      shareReplay(1),
    );
    return this.renewal;
  }

  /** The person chose their own password: the temporary one no longer forces the change. */
  passwordChanged(): void {
    const session = this.current();
    if (session?.mustChangePassword) {
      this.store({ ...session, mustChangePassword: false });
    }
  }

  /**
   * Drops the session here without telling the service: used when the service says the sign in is over (it was ended
   * from another device, or the token ran out).
   */
  expire(): void {
    this.clear();
  }

  /** Ends the sign in here at once and tells the service to end the refresh token (a failure is not shown). */
  logout(): void {
    this.channel?.post({ type: 'signout' });
    this.endHere();
  }

  /**
   * Signs out this tab after it sat idle: the refresh token it holds is ended at the service, but the other tabs are left
   * alone (one of them may be in use).
   */
  endIdle(): void {
    this.endHere();
  }

  /**
   * Asks the other tabs for a session and waits a moment. True when one answered (the token is then in use here), false
   * when none did: the person is signed out here too.
   */
  private borrow(): Observable<boolean> {
    if (!this.channel) {
      this.clear();
      return of(false);
    }
    const channel = this.channel;
    this.borrowing ??= defer(() => {
      const answered = this.offered.pipe(
        take(1),
        map(() => true),
      );
      const silent = timer(BORROW_WAIT_MILLISECONDS).pipe(map(() => false));
      queueMicrotask(() => channel.post({ type: 'request' }));
      return race(answered, silent);
    }).pipe(
      tap((found) => {
        if (!found) {
          this.clear();
        }
      }),
      finalize(() => (this.borrowing = null)),
      shareReplay(1),
    );
    return this.borrowing;
  }

  private hear(message: SessionMessage): void {
    if (message.type === 'signout') {
      this.endHere();
      return;
    }
    if (message.type === 'session') {
      // A tab that signed in itself keeps its own session; only one with none, or a borrowed one, takes the answer.
      if (!this.current() || this.current()?.borrowed) {
        const { accessToken, role, accountId, expiresAt } = message.session;
        this.store({ accessToken, refreshToken: null, role, accountId, expiresAt, borrowed: true });
        this.offered.next();
      }
      return;
    }
    // Only a tab that signed in itself answers: it can renew the token, so what it hands over is live.
    const own = this.current();
    if (own && !own.borrowed) {
      this.ensureSignedIn().subscribe((isSignedIn) => {
        const session = this.current();
        if (isSignedIn && session && !session.borrowed) {
          const { accessToken, role, accountId, expiresAt } = session;
          this.channel?.post({ type: 'session', session: { accessToken, role, accountId, expiresAt } });
        }
      });
    }
  }

  /** Signs out here: the refresh token this tab holds is ended at the service too. */
  private endHere(): void {
    const refreshToken = this.current()?.refreshToken;
    this.clear();
    if (refreshToken) {
      this.http
        .post<void>(accountsUrl('/api/v1/auth/logout'), { refreshToken })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
  }

  private start(tokens: TokenResponse): AuthSession {
    const session: AuthSession = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      role: tokens.role,
      accountId: tokens.accountId,
      expiresAt: Date.now() + tokens.expiresInSeconds * 1000,
      ...(tokens.mustChangePassword ? { mustChangePassword: true } : {}),
    };
    this.store(session);
    return session;
  }

  private store(session: AuthSession): void {
    this.current.set(session);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private clear(): void {
    this.current.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
    forgetMarkets();
  }
}

function readStoredSession(): AuthSession | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<AuthSession> | null;
    const isValid =
      !!stored &&
      typeof stored.accessToken === 'string' &&
      typeof stored.expiresAt === 'number' &&
      (stored.role === 'USER' || stored.role === 'ADMIN');
    return isValid ? (stored as AuthSession) : null;
  } catch {
    return null;
  }
}
