import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CryptoAnalyses, CryptoSubject } from './crypto.models';
import { CryptoAnalysisService } from './crypto-analysis.service';

describe('CryptoAnalysisService', () => {
  const coin: CryptoSubject = { kind: 'COIN', name: 'Solana', symbol: 'SOL', symbols: [] };
  const group: CryptoSubject = { kind: 'GROUP', name: 'DeFi', symbol: null, symbols: ['UNI', 'AAVE'] };
  let service: CryptoAnalysisService;
  let http: HttpTestingController;

  const state = (pending: ('GEMINI' | 'GROQ')[] = []): CryptoAnalyses => ({
    kind: 'COIN',
    name: 'Solana',
    symbol: 'SOL',
    analyses: [],
    pending,
    failures: [],
    providers: [],
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CryptoAnalysisService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the saved analyses of a coin by its ticker and of a group by its name', () => {
    service.getAnalyses(coin).subscribe();
    const first = http.expectOne((candidate) => candidate.url === '/api/crypto/analysis');
    expect(first.request.params.get('kind')).toBe('COIN');
    expect(first.request.params.get('symbol')).toBe('SOL');
    first.flush(state());

    service.getAnalyses(group).subscribe();
    const second = http.expectOne((candidate) => candidate.url === '/api/crypto/analysis');
    expect(second.request.params.get('kind')).toBe('GROUP');
    expect(second.request.params.get('name')).toBe('DeFi');
    expect(second.request.params.has('symbol')).toBe(false);
    second.flush(state());
  });

  it('asks a provider with the coins of the group in the body', () => {
    service.requestAnalysis(group, 'GROQ').subscribe();

    const request = http.expectOne((candidate) => candidate.url === '/api/crypto/analysis');
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('provider')).toBe('GROQ');
    expect(request.request.body).toEqual({ kind: 'GROUP', name: 'DeFi', symbol: null, symbols: ['UNI', 'AAVE'] });
    request.flush(state(['GROQ']));
  });
});
