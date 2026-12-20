import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ScreenerFilters, ScreenerResult } from './screener.models';
import { ScreenerService } from './screener.service';

const FILTERS: ScreenerFilters = {
  market: 'US',
  sector: 'Technology',
  industry: '',
  marketCap: '',
  peRatio: 'Under 25',
  roe: '',
  debtToEquity: '',
  dividendYield: '',
  revenueGrowth: '',
  profitMargin: '',
  idea: '',
};

describe('ScreenerService', () => {
  let service: ScreenerService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ScreenerService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the saved screens with a POST of the filters and no provider parameter', () => {
    let saved: ScreenerResult[] = [];
    service.getSaved(FILTERS).subscribe((result) => (saved = result));

    const request = http.expectOne('/api/screener/saved');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(FILTERS);
    request.flush([]);
    expect(saved).toEqual([]);
  });

  it('asks the chosen provider for a new list', () => {
    service.screen(FILTERS, 'GROQ').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/screener');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('provider')).toBe('GROQ');
    expect(request.request.body).toEqual(FILTERS);
    request.flush({});
  });
});
