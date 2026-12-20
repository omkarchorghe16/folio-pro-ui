import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EtfTypeAnalyses } from './etf.models';
import { EtfTypeAnalysisService } from './etf-type-analysis.service';

const state = (pending: string[]): EtfTypeAnalyses => ({
  market: 'US',
  name: 'Gold',
  analyses: [],
  pending: pending as never,
  failures: [],
  providers: [],
});

describe('EtfTypeAnalysisService', () => {
  let service: EtfTypeAnalysisService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EtfTypeAnalysisService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the saved analyses of a type by its name', () => {
    service.getAnalyses('India', 'Banking (Nifty Bank)').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/etf-types/india/analysis');
    expect(request.request.params.get('name')).toBe('Banking (Nifty Bank)');
    request.flush(state([]));
  });

  it('asks for a new analysis with the tickers and the chosen provider', () => {
    service.requestAnalysis('US', 'Gold', ['GLD', 'IAU'], 'GROQ').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/etf-types/us/analysis');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('provider')).toBe('GROQ');
    expect(request.request.body).toEqual({ name: 'Gold', symbols: ['GLD', 'IAU'] });
    request.flush(state(['GROQ']));
  });

  it('checks again until no provider is writing', () => {
    vi.useFakeTimers();
    try {
      const seen: number[] = [];
      service.watchPending('US', 'Gold').subscribe((next) => seen.push(next.pending.length));

      vi.advanceTimersByTime(3_000);
      http.expectOne((candidate) => candidate.url === '/api/etf-types/us/analysis').flush(state(['GEMINI']));
      vi.advanceTimersByTime(3_000);
      http.expectOne((candidate) => candidate.url === '/api/etf-types/us/analysis').flush(state([]));
      vi.advanceTimersByTime(10_000);

      expect(seen).toEqual([1, 0]);
    } finally {
      vi.useRealTimers();
    }
  });
});
