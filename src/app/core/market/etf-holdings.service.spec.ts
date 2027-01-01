import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EtfHoldings, EtfHoldingsService } from './etf-holdings.service';
import { REFRESH_POLL_MILLISECONDS } from './market-polling';

describe('EtfHoldingsService', () => {
  it('asks again while an ETF is still being read, and asks nothing without ETFs', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(EtfHoldingsService);
    const http = TestBed.inject(HttpTestingController);
    const statuses: string[] = [];
    const row = (status: string): EtfHoldings => ({ symbol: 'TEST', status, companies: [] }) as unknown as EtfHoldings;

    service.watch([]).subscribe();
    service.watch(['TEST']).subscribe(({ rows }) => statuses.push(rows[0].status));
    http.expectOne('/api/market/us/etf-holdings').flush({ rows: [row('LOADING')], refreshing: ['TEST'] });
    vi.advanceTimersByTime(REFRESH_POLL_MILLISECONDS);
    http.expectOne('/api/market/us/etf-holdings').flush({ rows: [row('READY')], refreshing: [] });

    expect(statuses).toEqual(['LOADING', 'READY']);
    http.verify();
    vi.useRealTimers();
  });
});
