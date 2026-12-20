import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { SESSION_CHANNEL, SessionChannel, SessionMessage } from './session-channel';

/** Two tabs: each has its own sessionStorage and its own service, and a message reaches the other tab only. */
class Bus {
  private readonly handlers = new Map<string, (message: SessionMessage) => void>();
  readonly sent: SessionMessage[] = [];
  channelFor(tab: string): SessionChannel {
    return {
      post: (message) => {
        this.sent.push(message);
        this.handlers.forEach((handler, other) => other !== tab && handler(message));
      },
      listen: (handler) => this.handlers.set(tab, handler),
    };
  }
}

const OWN = { accessToken: 'owner-access', refreshToken: 'owner-refresh', role: 'USER', accountId: 7 } as const;

/** One tab: its own service, HTTP backend and channel end; sessionStorage is read when the tab is created. */
function tab(bus: Bus, name: string, stored?: object): { service: AuthService; http: HttpTestingController } {
  sessionStorage.clear();
  if (stored) {
    sessionStorage.setItem('folio-session', JSON.stringify(stored));
  }
  const injector = createEnvironmentInjector(
    [provideHttpClient(), provideHttpClientTesting(), AuthService, { provide: SESSION_CHANNEL, useValue: bus.channelFor(name) }],
    TestBed.inject(EnvironmentInjector),
  );
  return { service: injector.get(AuthService), http: injector.get(HttpTestingController) };
}

describe('sharing the sign in with a new tab', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('gives a new tab a live access token and never the refresh token', async () => {
    const bus = new Bus();
    const first = tab(bus, 'first', { ...OWN, expiresAt: Date.now() + 600_000 });
    const second = tab(bus, 'second');
    let result: boolean | null = null;
    second.service.ensureSignedIn().subscribe((value) => (result = value));
    await vi.advanceTimersByTimeAsync(10);

    expect(result).toBe(true);
    expect(second.service.accessToken()).toBe('owner-access');
    expect(second.service.session()?.refreshToken).toBeNull();
    expect(second.service.session()?.borrowed).toBe(true);
    expect(JSON.stringify(bus.sent)).not.toContain('owner-refresh');
    expect(first.service.session()?.refreshToken).toBe('owner-refresh');
  });

  it('asks the signed-in tab to renew first, so the token handed over is live', async () => {
    const bus = new Bus();
    const first = tab(bus, 'first', { ...OWN, expiresAt: Date.now() + 1000 });
    const second = tab(bus, 'second');
    let result: boolean | null = null;
    second.service.ensureSignedIn().subscribe((value) => (result = value));
    await vi.advanceTimersByTimeAsync(10);

    first.http
      .expectOne('http://localhost:8083/api/v1/auth/refresh')
      .flush({ accessToken: 'renewed', refreshToken: 'r2', tokenType: 'Bearer', expiresInSeconds: 900, role: 'USER', accountId: 7 });
    await vi.advanceTimersByTimeAsync(10);

    expect(result).toBe(true);
    expect(second.service.accessToken()).toBe('renewed');
    second.http.expectNone('http://localhost:8083/api/v1/auth/refresh');
  });

  it('signs the new tab out when no tab answers', async () => {
    const bus = new Bus();
    const lonely = tab(bus, 'second');
    let result: boolean | null = null;
    lonely.service.ensureSignedIn().subscribe((value) => (result = value));
    await vi.advanceTimersByTimeAsync(1000);

    expect(result).toBe(false);
    expect(lonely.service.isSignedIn()).toBe(false);
  });

  it('asks again when the borrowed token runs out, and signs out when nobody answers', async () => {
    const bus = new Bus();
    const borrowed = tab(bus, 'second', {
      accessToken: 'old',
      refreshToken: null,
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 1000,
      borrowed: true,
    });
    let result: boolean | null = null;
    borrowed.service.ensureSignedIn().subscribe((value) => (result = value));
    await vi.advanceTimersByTimeAsync(1000);

    expect(bus.sent).toContainEqual({ type: 'request' });
    expect(result).toBe(false);
    expect(borrowed.service.isSignedIn()).toBe(false);
    borrowed.http.expectNone('http://localhost:8083/api/v1/auth/refresh');
  });

  it('does not answer from a borrowed session, which could not renew its token', async () => {
    const bus = new Bus();
    tab(bus, 'borrowed', {
      accessToken: 'b',
      refreshToken: null,
      role: 'USER',
      accountId: 7,
      expiresAt: Date.now() + 600_000,
      borrowed: true,
    });
    const second = tab(bus, 'second');
    let result: boolean | null = null;
    second.service.ensureSignedIn().subscribe((value) => (result = value));
    await vi.advanceTimersByTimeAsync(1000);

    expect(result).toBe(false);
  });

  it('signs every tab out together, and the tab that holds the refresh token ends it at the service', async () => {
    const bus = new Bus();
    const first = tab(bus, 'first', { ...OWN, expiresAt: Date.now() + 600_000 });
    const second = tab(bus, 'second');
    second.service.ensureSignedIn().subscribe();
    await vi.advanceTimersByTimeAsync(10);
    expect(second.service.isSignedIn()).toBe(true);

    second.service.logout();

    expect(first.service.isSignedIn()).toBe(false);
    first.http.expectOne('http://localhost:8083/api/v1/auth/logout');
  });
});
