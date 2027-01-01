import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HoldingDatesService } from './holding-dates.service';
import { daysLeftText } from './upcoming-dates';

/** The ISO day so many days from now, in the browser's own time zone. */
function inDays(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

describe('HoldingDatesService', () => {
  let service: HoldingDatesService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.setItem(
      'folio-session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', role: 'USER', accountId: 7, expiresAt: Date.now() + 3_600_000 }),
    );
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    service = TestBed.inject(HoldingDatesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    localStorage.clear();
  });

  function answerHoldings(market: string, symbols: string[]): void {
    http
      .expectOne((request) => request.url.endsWith(`/7/stock-holdings/${market}`))
      .flush(symbols.map((symbol) => ({ symbol, name: `${symbol} Inc` })));
  }

  function load(): void {
    service.load();
    answerHoldings('US', ['CHIP', 'BANK']);
    answerHoldings('India', []);
    const request = http.expectOne('/api/market/us/dates');
    expect(request.request.body.symbols).toEqual(['CHIP', 'BANK']);
    request.flush({
      rows: [
        {
          symbol: 'CHIP',
          isKnown: true,
          dates: [
            { kind: 'RESULTS', date: inDays(30), isExpected: false },
            { kind: 'EX_DIVIDEND', date: inDays(3), isExpected: true },
            { kind: 'SPLIT', date: inDays(-1), isExpected: false },
          ],
        },
        { symbol: 'BANK', isKnown: false, dates: [] },
        { symbol: 'NOT_HELD', isKnown: true, dates: [{ kind: 'RESULTS', date: inDays(1), isExpected: false }] },
      ],
      refreshing: [],
    });
  }

  it('lists the coming dates of what is held, soonest first, and marks the near ones', () => {
    load();
    expect(service.upcoming().map(({ symbol, title, daysLeft, isNear }) => [symbol, title, daysLeft, isNear])).toEqual([
      ['CHIP', 'Ex-dividend day', 3, true],
      ['CHIP', 'Results', 30, false],
    ]);
    expect(service.nearOf('US', 'CHIP')?.isExpected).toBe(true);
    expect(service.nearOf('India', 'CHIP')).toBeUndefined();
    expect(service.unknownSymbols()).toEqual(['BANK']);
    expect(service.isLoading()).toBe(false);
  });

  it('counts a near date until it was seen, also after a reload', () => {
    load();
    expect(service.unseen()).toHaveLength(1);
    service.markSeen();
    expect(service.unseen()).toHaveLength(0);
    load();
    expect(service.unseen()).toHaveLength(0);
  });

  it('reads the dates again only when other stocks are held', () => {
    service.holdingsChanged('US', ['CHIP']);
    load();
    service.holdingsChanged('US', ['BANK', 'CHIP']);
    service.holdingsChanged('US', ['BANK']);
    answerHoldings('US', ['BANK']);
    http.expectOne('/api/market/us/dates').flush({ rows: [], refreshing: [] });
    expect(service.upcoming()).toEqual([]);
  });

  it('says when a country could not be loaded', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.load();
    http.expectOne((request) => request.url.endsWith('/US')).flush('', { status: 500, statusText: 'Error' });
    answerHoldings('India', []);
    expect(service.isFailed()).toBe(true);
  });

  it('names the days that are left', () => {
    expect([0, 1, 5].map(daysLeftText)).toEqual(['Today', 'Tomorrow', 'In 5 days']);
  });
});
