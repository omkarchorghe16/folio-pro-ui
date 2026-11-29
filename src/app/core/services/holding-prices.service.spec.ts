import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HoldingPrice } from '../models/stock-holdings.models';
import { HoldingPricesService } from './holding-prices.service';
import { REFRESH_POLL_MILLISECONDS } from './us-market.service';

describe('HoldingPricesService (US)', () => {
  const url = '/api/market/us';
  let service: HoldingPricesService;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(HoldingPricesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const row = (price: number) => ({ symbol: 'AAPL', price: { value: price, source: 'Finnhub' } });

  it('shows saved prices at once and asks again while they are being refreshed', () => {
    const prices: (number | null)[] = [];
    let completed = false;
    service.getPrices('US', ['AAPL']).subscribe({
      next: (batch: HoldingPrice[]) => prices.push(...batch.map((entry) => entry.price)),
      complete: () => (completed = true),
    });

    const first = http.expectOne(url);
    expect(first.request.body).toEqual({ symbols: ['AAPL'], details: false });
    first.flush({ rows: [row(300)], refreshing: ['AAPL'] });
    vi.advanceTimersByTime(REFRESH_POLL_MILLISECONDS);
    http.expectOne(url).flush({ rows: [row(310)], refreshing: [] });

    expect(prices).toEqual([300, 310]);
    expect(completed).toBe(true);
  });

  it('keeps the saved prices when a later check fails', () => {
    let failed = false;
    let completed = false;
    service.getPrices('US', ['AAPL']).subscribe({
      error: () => (failed = true),
      complete: () => (completed = true),
    });

    http.expectOne(url).flush({ rows: [row(300)], refreshing: ['AAPL'] });
    vi.advanceTimersByTime(REFRESH_POLL_MILLISECONDS);
    http.expectOne(url).flush('', { status: 502, statusText: 'Bad Gateway' });

    expect(failed).toBe(false);
    expect(completed).toBe(true);
  });

  it('reports a failure of the first request', () => {
    let failed = false;
    service.getPrices('US', ['AAPL']).subscribe({ error: () => (failed = true) });

    http.expectOne(url).flush('', { status: 500, statusText: 'Server Error' });

    expect(failed).toBe(true);
  });
});
