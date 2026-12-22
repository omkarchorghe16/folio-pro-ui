import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { clearHttpCache, httpPolicyInterceptor } from './http-policy.interceptor';
import { requestIdOf } from './request-id';

describe('httpPolicyInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    clearHttpCache();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpPolicyInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  it('tries a read again when the service cannot be reached, then gives its answer', async () => {
    let answer: unknown;
    http.get('/api/ipo').subscribe((value) => (answer = value));
    controller.expectOne('/api/ipo').flush(null, { status: 503, statusText: 'Unavailable' });
    await vi.advanceTimersByTimeAsync(300);
    controller.expectOne('/api/ipo').flush({ ok: true });
    expect(answer).toEqual({ ok: true });
  });

  it('gives up after three tries and passes the failure on', async () => {
    let status = 0;
    http.get('/api/ipo').subscribe({ error: (error: { status: number }) => (status = error.status) });
    controller.expectOne('/api/ipo').flush(null, { status: 502, statusText: 'Bad gateway' });
    await vi.advanceTimersByTimeAsync(300);
    controller.expectOne('/api/ipo').flush(null, { status: 502, statusText: 'Bad gateway' });
    await vi.advanceTimersByTimeAsync(900);
    controller.expectOne('/api/ipo').flush(null, { status: 502, statusText: 'Bad gateway' });
    expect(status).toBe(502);
  });

  it('does not try again after a refusal such as a 404, or a change that failed', () => {
    http.get('/api/ipo/9').subscribe({ error: () => undefined });
    controller.expectOne('/api/ipo/9').flush(null, { status: 404, statusText: 'Not found' });
    http.post('/api/v1/accounts/me/email', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/accounts/me/email').flush(null, { status: 503, statusText: 'Unavailable' });
  });

  it('gives up a read that takes more than 45 seconds', async () => {
    let status = -1;
    http.get('/api/ipo').subscribe({ error: (error: { status: number }) => (status = error.status) });
    const request = controller.expectOne('/api/ipo');
    await vi.advanceTimersByTimeAsync(45_001);
    expect(status).toBe(0);
    expect(request.cancelled).toBe(true);
  });

  it('sends one request when the same read is asked twice at once', () => {
    const answers: unknown[] = [];
    http.get('/api/ipo').subscribe((value) => answers.push(value));
    http.get('/api/ipo').subscribe((value) => answers.push(value));
    controller.expectOne('/api/ipo').flush({ n: 1 });
    expect(answers).toEqual([{ n: 1 }, { n: 1 }]);
  });

  it('keeps a stable read for a minute, hands out copies, and forgets it after a change', async () => {
    const url = '/api/stock-symbols?market=US';
    let first: { names: string[] } | undefined;
    http.get<{ names: string[] }>(url).subscribe((value) => (first = value));
    controller.expectOne(url).flush({ names: ['AAPL'] });
    first?.names.push('changed by the page');

    let second: { names: string[] } | undefined;
    http.get<{ names: string[] }>(url).subscribe((value) => (second = value));
    controller.expectNone(url);
    expect(second).toEqual({ names: ['AAPL'] });

    await vi.advanceTimersByTimeAsync(61_000);
    http.get(url).subscribe();
    controller.expectOne(url).flush({ names: ['AAPL', 'MSFT'] });

    http.put('/api/v1/accounts/me/preferences', {}).subscribe();
    controller.expectOne('/api/v1/accounts/me/preferences').flush({});
    http.get(url).subscribe();
    controller.expectOne(url).flush({ names: [] });
  });

  it('does not keep a read that is not on the stable list', () => {
    http.get('/api/ipo').subscribe();
    controller.expectOne('/api/ipo').flush([]);
    http.get('/api/ipo').subscribe();
    controller.expectOne('/api/ipo').flush([]);
  });

  it('remembers the request ID of a failed answer', () => {
    let failure: unknown;
    http.get('/api/ipo/3').subscribe({ error: (error: unknown) => (failure = error) });
    controller.expectOne('/api/ipo/3').flush(null, { status: 500, statusText: 'Error', headers: { 'X-Request-ID': 'abc123' } });
    expect(requestIdOf(failure)).toBe('abc123');
  });
});
