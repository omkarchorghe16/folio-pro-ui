import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { MutualFundAnalysisService } from './mutual-fund-analysis.service';
import { MutualFundPreferencesService } from './mutual-fund-preferences.service';
import { MutualFundService } from './mutual-fund.service';
import { currentUserId } from '../auth/current-user';

describe('mutual fund services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the catalog from folio-market-feed-svc and leaves out empty filters', () => {
    const service = TestBed.inject(MutualFundService);

    service.findFunds({ category: 'equity-flexi-cap', q: '', amc: null, codes: [], sort: 'RETURN_3Y', page: 2, size: 25 }).subscribe();
    const list = http.expectOne((request) => request.url === '/api/mutual-funds/funds');
    expect(list.request.params.keys().sort()).toEqual(['category', 'page', 'size', 'sort']);
    expect(list.request.params.get('sort')).toBe('RETURN_3Y');
    list.flush({ funds: [], page: 2, size: 25, total: 0 });

    service.findFunds({ codes: ['122639', '119551'] }).subscribe();
    http.expectOne('/api/mutual-funds/funds?codes=122639,119551').flush({ funds: [], page: 0, size: 50, total: 0 });

    service.getFund('122639').subscribe();
    http.expectOne('/api/mutual-funds/funds/122639').flush({});
    service.getGroups().subscribe();
    http.expectOne('/api/mutual-funds/groups').flush({ groups: [], fundCount: 0, dataAsOf: null });
    service.getTopFunds(5).subscribe();
    http.expectOne('/api/mutual-funds/top-funds?limit=5').flush([]);
    let units: number[] = [];
    const sip = { schemeCode: '122639', planType: 'REGULAR' as const, amount: 5000, startDate: '2026-01-05', endDate: null };
    service.getInstalments(sip).subscribe((instalments) => (units = instalments.map((instalment) => instalment.units)));
    http
      .expectOne('/api/mutual-funds/funds/122639/instalments?planType=REGULAR&amount=5000&startDate=2026-01-05')
      .flush({ instalments: [{ units: 62.5 }] });
    expect(units).toEqual([62.5]);
    service.getSyncStatus().subscribe();
    http.expectOne('/api/mutual-funds/sync').flush({});
  });

  it('saves favorites and order in folio-portfolio-api for the current user', () => {
    const service = TestBed.inject(MutualFundPreferencesService);
    const base = `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}`;

    service.setFundFavorite('122639', true).subscribe();
    const favorite = http.expectOne(`${base}/favorite-mutual-funds/122639`);
    expect(favorite.request.method).toBe('PUT');
    expect(favorite.request.body).toEqual({ isFavorite: true });
    favorite.flush(null);

    service.saveFundOrder('equity-flexi-cap', ['2', '1']).subscribe();
    const order = http.expectOne(`${base}/mutual-fund-order/categories/equity-flexi-cap`);
    expect(order.request.body).toEqual({ schemeCodes: ['2', '1'] });
    order.flush({});

    service.saveCategoryOrder(['debt-liquid']).subscribe();
    expect(http.expectOne(`${base}/mutual-fund-order/categories`).request.body).toEqual({ categoryKeys: ['debt-liquid'] });
  });

  it('asks for an analysis of a fund with the provider in the query', () => {
    const service = TestBed.inject(MutualFundAnalysisService);

    service.requestAnalysis('FUND', '122639', 'GROQ').subscribe();
    const request = http.expectOne((candidate) => candidate.url === '/api/mutual-funds/analysis');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('kind')).toBe('FUND');
    expect(request.request.params.get('key')).toBe('122639');
    expect(request.request.params.get('provider')).toBe('GROQ');
    request.flush({ kind: 'FUND', key: '122639', name: 'x', analyses: [], pending: [], failures: [], providers: [] });
  });
});
