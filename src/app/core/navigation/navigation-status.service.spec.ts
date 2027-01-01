import { TestBed } from '@angular/core/testing';
import { NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { NavigationStatus } from './navigation-status.service';

const MISSING = new TypeError('Failed to fetch dynamically imported module: http://localhost/chunk-Old.js');

describe('NavigationStatus', () => {
  const events = new Subject<unknown>();
  let status: NavigationStatus;
  let load: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { events } }] });
    status = TestBed.inject(NavigationStatus);
    load = vi.spyOn(status, 'load').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows progress only while a page takes noticeable time', () => {
    vi.useFakeTimers();
    events.next(new NavigationStart(1, '/etfs/us'));
    expect(status.isOpening()).toBe(false);
    vi.advanceTimersByTime(200);
    expect(status.isOpening()).toBe(true);
    events.next(new NavigationEnd(1, '/etfs/us', '/etfs/us'));
    expect(status.isOpening()).toBe(false);
  });

  it('loads the address anew when a deploy removed the file of the page, once', async () => {
    await status.handleFailure(new NavigationError(1, '/etfs/us', MISSING));
    expect(load).toHaveBeenCalledExactlyOnceWith('/etfs/us');
    expect(status.failedUrl()).toBeNull();

    await status.handleFailure(new NavigationError(1, '/etfs/us', MISSING));
    expect(load).toHaveBeenCalledOnce();
    expect(status.failedUrl()).toBe('/etfs/us');
  });

  it('says so when the server does not answer or the page itself fails, until the next click', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await status.handleFailure(new NavigationError(1, '/crypto', MISSING));
    expect(status.failedUrl()).toBe('/crypto');
    events.next(new NavigationStart(2, '/ipo'));
    expect(status.failedUrl()).toBeNull();

    await status.handleFailure(new NavigationError(2, '/ipo', new Error('broken page')));
    expect(status.failedUrl()).toBe('/ipo');
    expect(load).not.toHaveBeenCalled();
  });
});
