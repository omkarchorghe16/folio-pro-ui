import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SavedPrice, SavedPricesService } from './saved-prices.service';

describe('SavedPricesService', () => {
  it('asks for at most 500 symbols in one call and joins the answers', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const symbols = Array.from({ length: 501 }, (_, index) => `S${index}`);
    let prices: SavedPrice[] = [];
    TestBed.inject(SavedPricesService)
      .listSavedPrices('INDIA', symbols)
      .subscribe((answer) => (prices = answer));

    const calls = http.match('/api/market/india/saved-prices');
    expect(calls.map(({ request }) => request.body.symbols.length)).toEqual([500, 1]);
    calls.forEach((call, index) => call.flush([{ symbol: `S${index}`, price: 1, priceDate: '2027-01-01' }]));

    expect(prices.map(({ symbol }) => symbol)).toEqual(['S0', 'S1']);
  });
});
