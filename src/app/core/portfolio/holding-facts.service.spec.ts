import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HoldingFacts, HoldingFactsService } from './holding-facts.service';

describe('HoldingFactsService', () => {
  function setUp() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(HoldingFactsService), http: TestBed.inject(HttpTestingController) };
  }

  it('reads the facts of US holdings, with null for what is not known', () => {
    const { service, http } = setUp();
    let facts: ReadonlyMap<string, HoldingFacts> = new Map();
    service.watch('US', ['AAPL', 'NEW']).subscribe((latest) => (facts = latest));

    const call = http.expectOne('/api/market/us');
    expect(call.request.body).toEqual({ symbols: ['AAPL', 'NEW'], details: true });
    call.flush({
      rows: [{ symbol: 'AAPL', marketCap: { value: 3e12, source: 'FMP' }, beta: { value: 1.2, source: 'FMP' } }, { symbol: 'NEW' }],
      refreshing: [],
    });

    expect(facts.get('AAPL')).toEqual({ marketCap: 3e12, beta: 1.2, week52High: null, week52Low: null });
    expect(facts.get('NEW')?.marketCap).toBeNull();
  });

  it("finds India's in the company profile, and asks nothing for no stocks", () => {
    const { service, http } = setUp();
    let facts: ReadonlyMap<string, HoldingFacts> = new Map();
    service.watch('India', []).subscribe();
    service.watch('India', ['TCS']).subscribe((latest) => (facts = latest));

    http.expectOne('/api/market/india').flush({
      rows: [{ symbol: 'TCS', company: { value: { marketCap: 1.2e13, week52High: 4000 }, source: 'Tapetide' } }],
      refreshing: [],
    });

    expect(facts.get('TCS')).toEqual({ marketCap: 1.2e13, beta: null, week52High: 4000, week52Low: null });
  });
});
