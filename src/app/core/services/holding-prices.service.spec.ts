import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HoldingPrice } from '../models/stock-holdings.models';
import { HoldingPricesService } from './holding-prices.service';

describe('HoldingPricesService (US)', () => {
  let service: HoldingPricesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(HoldingPricesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks FMP only for the symbols Finnhub has no price for', () => {
    const prices: HoldingPrice[] = [];
    service.getPrices('US', ['AAPL', 'MSFT']).subscribe((batch) => prices.push(...batch));

    http.expectOne('/api/us/finnhub/market-data/AAPL?details=false').flush({ symbol: 'AAPL', price: 310 });
    http.expectOne('/api/us/finnhub/market-data/MSFT?details=false').flush(null, { status: 204, statusText: '' });
    const fmp = http.expectOne('/api/fmp/profiles');
    expect(fmp.request.body).toEqual({ symbols: ['MSFT'] });
    fmp.flush([{ symbol: 'MSFT', price: 490 }]);

    expect(prices.map((price) => [price.symbol, price.price])).toEqual([['AAPL', 310], ['MSFT', 490]]);
  });

  it('reports a failure when neither provider has a price', () => {
    let failed = false;
    service.getPrices('US', ['AAPL']).subscribe({ error: () => (failed = true) });

    http.expectOne('/api/us/finnhub/market-data/AAPL?details=false')
      .flush('', { status: 500, statusText: 'Server Error' });
    http.expectOne('/api/fmp/profiles').flush('', { status: 502, statusText: 'Bad Gateway' });

    expect(failed).toBe(true);
  });
});
