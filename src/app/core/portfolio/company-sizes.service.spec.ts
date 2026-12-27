import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompanySizesService } from './company-sizes.service';

describe('CompanySizesService', () => {
  function setUp() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(CompanySizesService), http: TestBed.inject(HttpTestingController) };
  }

  it('reads the market value of US companies and leaves unknown ones out', () => {
    const { service, http } = setUp();
    let sizes: ReadonlyMap<string, number> = new Map();
    service.watch('US', ['AAPL', 'NEW']).subscribe((latest) => (sizes = latest));

    const call = http.expectOne('/api/market/us');
    expect(call.request.body).toEqual({ symbols: ['AAPL', 'NEW'], details: true });
    call.flush({ rows: [{ symbol: 'AAPL', marketCap: { value: 3e12, source: 'FMP' } }, { symbol: 'NEW' }], refreshing: [] });

    expect([...sizes]).toEqual([['AAPL', 3e12]]);
  });

  it("finds India's in the company profile, and asks nothing for no stocks", () => {
    const { service, http } = setUp();
    let sizes: ReadonlyMap<string, number> = new Map();
    service.watch('India', []).subscribe();
    service.watch('India', ['TCS']).subscribe((latest) => (sizes = latest));

    http
      .expectOne('/api/market/india')
      .flush({ rows: [{ symbol: 'TCS', company: { value: { marketCap: 1.2e13 }, source: 'Tapetide' } }], refreshing: [] });

    expect([...sizes]).toEqual([['TCS', 1.2e13]]);
  });
});
