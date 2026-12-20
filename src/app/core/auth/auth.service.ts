import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { forgetMarkets } from '../../shared/state/market-memory';
import { AuthSession, TokenResponse } from './auth.models';

const STORAGE_KEY = 'folio-session';
/** A token this close to its end is renewed before it is used. */
const RENEW_MARGIN_MILLISECONDS = 30_000;

/**
 * Who is signed in. The session is kept in sessionStorage, so a reload keeps it and closing the tab ends it. Signing in
 * with an address that has no "@" is the placeholder admin sign in.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<AuthSession | null>(readStoredSession());

  private renewal: Observable<boolean> | null = null;
  readonly session = this.current.asReadonly();
  readonly isSignedIn = computed(() => this.current() !== null);
  readonly isAdmin = computed(() => this.current()?.role === 'ADMIN');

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
      return of(false);
    }
    if (session.expiresAt - Date.now() > RENEW_MARGIN_MILLISECONDS) {
      return of(true);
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

  /**
   * Drops the session here without telling the service: used when the service says the sign in is over (it was ended
   * from another device, or the token ran out).
   */
  expire(): void {
    this.clear();
  }

  /** Ends the sign in here at once and tells the service to end the refresh token (a failure is not shown). */
  logout(): void {
    const refreshToken = this.current()?.refreshToken;
    this.clear();
    if (refreshToken) {
      this.http.post<void>(accountsUrl('/api/v1/auth/logout'), { refreshToken }).pipe(catchError(() => of(null))).subscribe();
    }
  }

  private start(tokens: TokenResponse): AuthSession {
    const session: AuthSession = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      role: tokens.role,
      accountId: tokens.accountId,
      expiresAt: Date.now() + tokens.expiresInSeconds * 1000,
    };
    this.current.set(session);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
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
    const isValid = !!stored && typeof stored.accessToken === 'string' && typeof stored.expiresAt === 'number'
      && (stored.role === 'USER' || stored.role === 'ADMIN');
    return isValid ? (stored as AuthSession) : null;
  } catch {
    return null;
  }
}
