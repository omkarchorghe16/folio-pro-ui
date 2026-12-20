import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EtfAnalyses, EtfSubject } from './etf.models';
import { EtfAnalysisService } from './etf-analysis.service';

describe('EtfAnalysisService', () => {
  const india: EtfSubject = { market: 'India', symbol: 'NIFTYBEES', name: 'Nifty 50 BeES', types: ['Nifty 50'] };
  const us: EtfSubject = { market: 'US', symbol: 'SPY', name: null, types: [] };
  let service: EtfAnalysisService;
  let http: HttpTestingController;

  const state = (pending: ('GEMINI' | 'GROQ')[] = []): EtfAnalyses => ({
    market: 'INDIA',
    symbol: 'NIFTYBEES',
    analyses: [],
    pending,
    failures: [],
    providers: [],
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EtfAnalysisService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the saved analyses of an ETF by market and ticker', () => {
    service.getAnalyses(india).subscribe();
    const first = http.expectOne((candidate) => candidate.url === '/api/etfs/india/analysis');
    expect(first.request.params.get('symbol')).toBe('NIFTYBEES');
    first.flush(state());

    service.getAnalyses(us).subscribe();
    http.expectOne((candidate) => candidate.url === '/api/etfs/us/analysis').flush(state());
  });

  it('asks a provider with the name and types in the body', () => {
    service.requestAnalysis(india, 'GROQ').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/etfs/india/analysis');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('provider')).toBe('GROQ');
    expect(request.request.body).toEqual({ symbol: 'NIFTYBEES', name: 'Nifty 50 BeES', types: ['Nifty 50'] });
    request.flush(state(['GROQ']));
  });
});
