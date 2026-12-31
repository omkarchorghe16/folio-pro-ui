import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { StockSalesService } from './stock-sales.service';

describe('StockSalesService', () => {
  it('lists, adds, changes and removes the sales of one market', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(StockSalesService);
    const http = TestBed.inject(HttpTestingController);
    const isSales = (suffix: string) => (request: { url: string }) =>
      new RegExp(`/api/v1/users/\\d+/stock-sales/US${suffix}$`).test(request.url);
    const change = { saleDate: '2026-01-05', boughtDate: null, quantity: 10, amount: 500 };

    service.listSales('US').subscribe();
    service.createSale('US', { holdingId: 5, ...change }).subscribe();
    service.updateSale('US', 3, change).subscribe();
    service.deleteSale('US', 3).subscribe();

    const calls = [...http.match(isSales('')), ...http.match(isSales('/3'))];
    expect(calls.map(({ request: sent }) => [sent.method, sent.body])).toEqual([
      ['GET', null],
      ['POST', { holdingId: 5, ...change }],
      ['PUT', change],
      ['DELETE', null],
    ]);
    http.verify();
  });
});
