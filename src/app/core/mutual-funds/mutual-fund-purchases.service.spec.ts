import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MutualFundPurchasesService } from './mutual-fund-purchases.service';

describe('MutualFundPurchasesService', () => {
  let service: MutualFundPurchasesService;
  let http: HttpTestingController;
  const isPurchases = (suffix: string) => (request: { url: string }) =>
    new RegExp(`/api/v1/users/\\d+/mutual-fund-purchases${suffix}$`).test(request.url);

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MutualFundPurchasesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists, adds, changes and removes the purchases of the signed-in person', () => {
    const change = {
      planType: 'DIRECT' as const,
      investmentType: 'SIP' as const,
      purchaseDate: '2026-01-05',
      amount: null,
      units: null,
      sipAmount: 5000,
      sipEndDate: null,
      totalsDate: null,
    };
    service.listPurchases().subscribe();
    service.createPurchase({ schemeCode: '100001', fundName: 'Sample', ...change }).subscribe();
    service.updatePurchase(3, change).subscribe();
    service.deletePurchase(3).subscribe();

    const calls = [...http.match(isPurchases('')), ...http.match(isPurchases('/3'))];
    expect(calls.map(({ request }) => [request.method, request.body])).toEqual([
      ['GET', null],
      ['POST', { schemeCode: '100001', fundName: 'Sample', ...change }],
      ['PUT', change],
      ['DELETE', null],
    ]);
  });
});
