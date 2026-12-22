import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import { sessionEndNotice } from './session-ended';
import { IDLE_LIMIT_MILLISECONDS, RECHECK_AFTER_MILLISECONDS, SessionWatcher } from './session-watcher';

describe('SessionWatcher', () => {
  let watcher: SessionWatcher;
  let controller: HttpTestingController;
  let signedIn: boolean;
  let renewable: boolean;
  const endIdle = vi.fn();
  const navigate = vi.fn();
  const base = 1_000_000;

  beforeEach(() => {
    signedIn = true;
    renewable = true;
    endIdle.mockReset();
    navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { isSignedIn: () => signedIn, endIdle, ensureSignedIn: () => of(renewable) },
        },
        { provide: Router, useValue: { navigate } },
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

  it('does nothing for a person who is not signed in', () => {
    signedIn = false;
    watcher.noteActivity(true, base + IDLE_LIMIT_MILLISECONDS * 2);
    watcher.watch(base + IDLE_LIMIT_MILLISECONDS * 2);
    expect(endIdle).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('has a notice for each reason and none for anything else', () => {
    expect(sessionEndNotice('expired')).toContain('session has ended');
    expect(sessionEndNotice('idle')).toContain('idle');
    expect(sessionEndNotice('x')).toBe('');
    expect(sessionEndNotice(null)).toBe('');
  });
});
