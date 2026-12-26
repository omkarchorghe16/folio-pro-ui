import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { AnalysisTarget, AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { CryptoAnalysisService } from '../../core/crypto/crypto-analysis.service';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { EtfTypeAnalysisService } from '../../core/etf/etf-type-analysis.service';
import { IpoService } from '../../core/ipo/ipo.service';
import { MutualFundAnalysisService } from '../../core/mutual-funds/mutual-fund-analysis.service';
import { SectorResearchService } from '../../core/sectors/sector-research.service';
import { StockAnalysisService } from '../../core/watchlists/stock-analysis.service';
import { AnalysisDockComponent } from './analysis-dock.component';

const listing = { id: 'x', market: 'US', name: 'Newco' } as never;
const targets: AnalysisTarget[] = [
  { kind: 'stock', subject: { market: 'US', symbol: 'AAPL', name: 'Apple', sector: null, industry: null } as never },
  { kind: 'etf', subject: { market: 'US', symbol: 'SPY', name: 'SPDR', types: [] } },
  { kind: 'etf-type', market: 'US', name: 'Gold', symbols: [] },
  { kind: 'sector', market: 'US', sector: { id: 1, name: 'Energy' } as never, industry: null },
  { kind: 'crypto', subject: { kind: 'COIN', name: 'Bitcoin', symbol: 'BTC', symbols: [] } },
  { kind: 'mutual-fund', subjectKind: 'FUND', key: '1', name: 'A fund' },
  { kind: 'ipo', listing },
];

describe('analysis dock', () => {
  const answer = new Subject<unknown>();
  const service = { getAnalyses: () => answer, watchPending: () => new Subject(), requestAnalysis: () => of() };

  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ...[
          StockAnalysisService,
          EtfAnalysisService,
          EtfTypeAnalysisService,
          SectorResearchService,
          CryptoAnalysisService,
          MutualFundAnalysisService,
          IpoService,
        ].map((provide) => ({ provide, useValue: service })),
      ],
    }),
  );

  it('shows a tab for every kind of analysis, opens one and removes it', async () => {
    const windows = TestBed.inject(AnalysisWindows);
    targets.forEach((target) => windows.minimize({ ...target, id: target.kind, title: target.kind, about: 'AI analysis' }));
    const fixture = TestBed.createComponent(AnalysisDockComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelectorAll('.restore').length).toBe(targets.length);
    expect(page.querySelector('.tab-status')?.textContent).toContain('Loading…');

    page.querySelector<HTMLButtonElement>('.restore')!.click();
    fixture.detectChanges();
    expect(windows.openId()).toBe('stock');

    page.querySelector<HTMLButtonElement>('button[aria-label="Minimize AI analysis"]')!.click();
    expect(windows.openId()).toBeNull();

    page.querySelector<HTMLButtonElement>('button[aria-label="Remove stock"]')!.click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.restore').length).toBe(targets.length - 1);
  });
});
