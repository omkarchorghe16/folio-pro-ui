import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { StockAnalyses, StockSubject } from './stock-analysis.models';
import { StockAnalysisService } from './stock-analysis.service';

describe('StockAnalysisService', () => {
  const india: StockSubject = {
    market: 'India',
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    sector: 'Energy',
    industry: null,
    watchlists: null,
  };
  const us: StockSubject = { market: 'US', symbol: 'AAPL', name: null, sector: null, industry: null, watchlists: null };
  let service: StockAnalysisService;
  let http: HttpTestingController;

  const state = (): StockAnalyses => ({ market: 'INDIA', symbol: 'RELIANCE', analyses: [], pending: [], failures: [], providers: [] });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(StockAnalysisService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the saved analyses of a stock by market and ticker', () => {
    service.getAnalyses(india).subscribe();
    const first = http.expectOne((candidate) => candidate.url === '/api/stocks/india/analysis');
    expect(first.request.method).toBe('GET');
    expect(first.request.params.get('symbol')).toBe('RELIANCE');
    first.flush(state());

    service.getAnalyses(us).subscribe();
    http.expectOne((candidate) => candidate.url === '/api/stocks/us/analysis').flush(state());
  });

  it('asks a provider with the company name, sector and industry in the body', () => {
    service.requestAnalysis(india, 'AUTO').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/stocks/india/analysis');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('provider')).toBe('AUTO');
    expect(request.request.body).toEqual({
      symbol: 'RELIANCE',
      name: 'Reliance Industries',
      sector: 'Energy',
      industry: null,
      watchlists: null,
    });
    request.flush(state());
  });
});
