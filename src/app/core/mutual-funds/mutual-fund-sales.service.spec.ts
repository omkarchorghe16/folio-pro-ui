import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MutualFundSalesService } from './mutual-fund-sales.service';

describe('MutualFundSalesService', () => {
  it('lists, adds, changes and undoes the sales of the signed-in person', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(MutualFundSalesService);
    const http = TestBed.inject(HttpTestingController);
    const isSales = (suffix: string) => (request: { url: string }) =>
      new RegExp(`/api/v1/users/\\d+/mutual-fund-sales${suffix}$`).test(request.url);
    const change = { saleDate: '2026-01-05', units: 10, amount: 500 };
    const request = { schemeCode: '100001', fundName: 'Sample', planType: 'DIRECT' as const, ...change };

    service.listSales().subscribe();
    service.createSale(request).subscribe();
    service.updateSale(3, change).subscribe();
    service.deleteSale(3).subscribe();

    const calls = [...http.match(isSales('')), ...http.match(isSales('/3'))];
    expect(calls.map(({ request: sent }) => [sent.method, sent.body])).toEqual([
      ['GET', null],
      ['POST', request],
      ['PUT', change],
      ['DELETE', null],
    ]);
    http.verify();
  });
});
