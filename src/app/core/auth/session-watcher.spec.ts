import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { AuthService } from './auth.service';
import { SESSION_CHANNEL, SessionMessage } from './session-channel';
import { sessionEndNotice } from './session-ended';
import { IDLE_LIMIT_MILLISECONDS, RECHECK_AFTER_MILLISECONDS, SessionWatcher, WARNING_MILLISECONDS } from './session-watcher';

describe('SessionWatcher', () => {
  let watcher: SessionWatcher;
  let controller: HttpTestingController;
  const signedIn = signal(true);
  let isOpenPage: boolean;
  let isNavigating: boolean;
  let renewable: boolean;
  const endIdle = vi.fn();
  const navigate = vi.fn();
  const base = 1_000_000;
  const warningAt = base + IDLE_LIMIT_MILLISECONDS - WARNING_MILLISECONDS;
  let sent: SessionMessage[];
  let hear: (message: SessionMessage) => void;

  beforeEach(() => {
    signedIn.set(true);
    isOpenPage = false;
    isNavigating = false;
    renewable = true;
    sent = [];
    endIdle.mockReset();
    navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SESSION_CHANNEL,
          useValue: {
            post: (message: SessionMessage) => sent.push(message),
            listen: (handler: typeof hear) => (hear = handler),
          },
        },
        {
          provide: AuthService,
          useValue: { isSignedIn: signedIn, endIdle, ensureSignedIn: () => of(renewable) },
        },
        {
          provide: Router,
          useValue: {
            navigate,
            currentNavigation: () => (isNavigating ? {} : null),
            get routerState() {
              const child = { routeConfig: isOpenPage ? { path: 'about' } : { canActivateChild: [() => true] }, firstChild: null };
              return { snapshot: { root: { routeConfig: null, firstChild: child } } };
            },
          },
        },
      ],
    });
    watcher = TestBed.inject(SessionWatcher);
    controller = TestBed.inject(HttpTestingController);
    watcher.noteActivity(true, base);
  });

  it('does nothing for a click soon after the last one', () => {
    watcher.noteActivity(true, base + 5_000);
    controller.expectNone(() => true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks the service whether the sign in stands on the first click after a pause', () => {
    watcher.noteActivity(true, base + RECHECK_AFTER_MILLISECONDS + 1);
    const request = controller.expectOne((candidate) => candidate.url.endsWith('/api/v1/accounts/me'));
    request.flush({});
    expect(navigate).not.toHaveBeenCalled();
  });

  it('goes to Sign in saying the session ended when the token cannot be renewed', () => {
    renewable = false;
    watcher.noteActivity(true, base + RECHECK_AFTER_MILLISECONDS + 1);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
    controller.expectNone(() => true);
  });

  it('signs out after 30 minutes without a click', () => {
    watcher.noteActivity(true, base + IDLE_LIMIT_MILLISECONDS);
    expect(endIdle).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'idle' } });
  });

  it('counts a return to the tab as no touch, so the idle time keeps running', () => {
    watcher.noteActivity(false, base + IDLE_LIMIT_MILLISECONDS - 1_000);
    watcher.noteActivity(true, base + IDLE_LIMIT_MILLISECONDS + 1_000);
    expect(endIdle).toHaveBeenCalledOnce();
  });

  it('the periodic look signs out an idle page and ends a session that cannot be renewed', () => {
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS);
    expect(endIdle).toHaveBeenCalledOnce();
    navigate.mockReset();
    renewable = false;
    watcher.watch(base + 1_000);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('leaves the page at once when the session ends in another way, such as signing out in another tab', () => {
    signedIn.set(false);
    TestBed.tick();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('leaves a page without a session on the next click and at the periodic look', () => {
    signedIn.set(false);
    watcher.noteActivity(true, base + 1);
    watcher.watch(base + 2);
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it('does not disturb a navigation under way, such as the one of Sign out', () => {
    isNavigating = true;
    signedIn.set(false);
    TestBed.tick();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does nothing on an open page for a person who is not signed in', () => {
    isOpenPage = true;
    signedIn.set(false);
    TestBed.tick();
    watcher.noteActivity(true, base + IDLE_LIMIT_MILLISECONDS * 2);
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS * 2);
    expect(endIdle).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks two minutes before the idle sign out, and Continue keeps the session', () => {
    watcher.watch(warningAt - 1);
    expect(watcher.secondsLeft()).toBeNull();
    watcher.watch(warningAt);
    expect(watcher.secondsLeft()).toBe(120);

    watcher.stay(warningAt + 30_000);
    expect(watcher.secondsLeft()).toBeNull();
    controller.expectOne((candidate) => candidate.url.endsWith('/api/v1/accounts/me')).flush({});
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS + 1);
    expect(endIdle).not.toHaveBeenCalled();
  });

  it('takes only an answer in the popup while it asks, and signs out without one', () => {
    watcher.watch(warningAt);
    watcher.noteActivity(true, warningAt + 1_000);
    expect(watcher.secondsLeft()).not.toBeNull();
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS);
    expect(endIdle).toHaveBeenCalledOnce();
    expect(watcher.secondsLeft()).toBeNull();
  });

  it('Continue comes too late after the limit, such as after the computer slept', () => {
    watcher.watch(warningAt);
    watcher.stay(base + IDLE_LIMIT_MILLISECONDS + 1);
    expect(endIdle).toHaveBeenCalledOnce();
  });

  it('tells the other tabs about clicks, not about every one, and stays while another tab is used', () => {
    watcher.start();
    sent = [];
    watcher.noteActivity(true, base + 11_000);
    watcher.noteActivity(true, base + 12_000);
    expect(sent).toEqual([{ type: 'activity', at: base + 11_000 }]);

    watcher.watch(warningAt + 12_000);
    hear({ type: 'activity', at: warningAt + 13_000 });
    expect(watcher.secondsLeft()).toBeNull();
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS + 12_000);
    expect(endIdle).not.toHaveBeenCalled();
  });

  it('has a notice for each reason and none for anything else', () => {
    expect(sessionEndNotice('expired')).toContain('session has ended');
    expect(sessionEndNotice('idle')).toContain('idle');
    expect(sessionEndNotice('x')).toBe('');
    expect(sessionEndNotice(null)).toBe('');
  });
});
