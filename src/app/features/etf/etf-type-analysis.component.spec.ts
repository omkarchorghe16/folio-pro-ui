import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { EtfTypeAnalyses, EtfTypeAnalysis, EtfTypeAnalysisContent } from '../../core/etf/etf.models';
import { EtfTypeAnalysisService } from '../../core/etf/etf-type-analysis.service';
import { EtfTypeAnalysisComponent, toSegments } from './etf-type-analysis.component';

const content: EtfTypeAnalysisContent = {
  summary: 'Gold ETFs hold bullion.',
  usedFor: ['Hedge'],
  boundaries: null,
  categoryStats: [{ label: 'ETFs', value: '12', note: null }],
  composition: [
    { name: 'Physical gold', sharePercent: 95, note: null },
    { name: 'Cash', sharePercent: null, note: null },
  ],
  topHoldings: [],
  howItWorks: [],
  structure: null,
  indices: [],
  countries: [],
  developments: [],
  calendarYears: [],
  lifeCycle: null,
  drivers: [],
  issuers: [],
  performance: null,
  costs: null,
  tax: null,
  valuation: null,
  comparisons: [],
  portfolioRole: null,
  risks: [{ title: 'Price swings', level: 'HIGH', detail: null }],
  etfs: [{ name: 'Gold BeES', symbol: 'GOLDBEES', issuer: null, expenseRatio: '0.8%', aum: null, note: null }],
  bestEtfs: [],
  worstEtfs: [],
  fundAlternatives: [],
  verdict: null,
  sources: [],
  notes: 'Estimates only.',
};

function saved(provider: 'GEMINI' | 'GROQ', extra: Partial<EtfTypeAnalysisContent> = {}): EtfTypeAnalysis {
  return {
    provider,
    model: 'm',
    generatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    content: { ...content, ...extra },
  };
}

function state(extra: Partial<EtfTypeAnalyses> = {}): EtfTypeAnalyses {
  return {
    market: 'US',
    name: 'Gold',
    analyses: [],
    pending: [],
    failures: [],
    providers: [
      { provider: 'GEMINI', configured: true },
      { provider: 'GROQ', configured: true },
    ],
    ...extra,
  };
}

describe('EtfTypeAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<EtfTypeAnalysisComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [EtfTypeAnalysisComponent],
      providers: [provideRouter([]), { provide: EtfTypeAnalysisService, useValue: { getAnalyses, requestAnalysis, watchPending } }],
    });
    fixture = TestBed.createComponent(EtfTypeAnalysisComponent);
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('name', 'Gold');
    fixture.componentRef.setInput('symbols', ['GLD', 'IAU']);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, label: string): void => {
    [...page.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getAnalyses.mockReset().mockReturnValue(of(state({ analyses: [saved('GEMINI')] })));
    requestAnalysis.mockReset().mockReturnValue(of(state()));
    watchPending.mockReset().mockReturnValue(of());
  });

  it('shows the saved analysis without calling a provider', () => {
    const page = render();

    expect(getAnalyses).toHaveBeenCalledWith('US', 'Gold');
    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('Gold ETFs hold bullion.');
    expect(text(page)).toContain('Price swings');
    expect(text(page)).toContain('Gold BeES');
    expect(text(page)).toContain('Estimates only.');
    expect(page.querySelector('app-donut-chart')).not.toBeNull();
    expect(page.querySelector('app-sector-audio')).not.toBeNull();
  });

  it('leaves out the sections only the second part writes', () => {
    const page = render();

    expect(text(page)).not.toContain('Life cycle');
    expect(text(page)).not.toContain('Costs and liquidity');
  });

  it('shows the sections of a full analysis', () => {
    getAnalyses.mockReturnValue(
      of(
        state({
          analyses: [
            saved('GEMINI', {
              lifeCycle: { stage: 'MATURE', nature: 'HEDGE', reasoning: 'Old asset' },
              costs: { expenseRatio: '0.4%', tracking: null, liquidity: null, hiddenCosts: [] },
            }),
          ],
        }),
      ),
    );

    const page = render();

    expect(text(page)).toContain('Life cycle');
    expect(text(page)).toContain('Mature');
    expect(text(page)).toContain('0.4%');
  });

  it('asks the provider picked without a saved analysis, with the tickers of the type', () => {
    const page = render();

    click(page, 'Fetch AI');

    expect(requestAnalysis).toHaveBeenCalledWith('US', 'Gold', ['GLD', 'IAU'], 'AUTO');
  });

  it('asks again with Fetch AI for the shown provider', () => {
    const page = render();

    click(page, 'Fetch AI');

    expect(requestAnalysis).toHaveBeenCalledWith('US', 'Gold', ['GLD', 'IAU'], 'AUTO');
  });

  it('says which provider is writing and follows it until it is done', () => {
    const updates = new Subject<EtfTypeAnalyses>();
    requestAnalysis.mockReturnValue(of(state({ pending: ['GROQ'] })));
    watchPending.mockReturnValue(updates);
    const page = render();

    click(page, 'Fetch AI');
    expect(text(page)).toContain('The AI is writing the analysis');

    updates.next(state({ analyses: [saved('GEMINI'), saved('GROQ')] }));
    fixture.detectChanges();
    expect(text(page)).not.toContain('is writing the analysis');
  });

  it('shows what a provider reported and when the analysis cannot be loaded', () => {
    getAnalyses.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Gemini reached its free limit' }] })));
    expect(text(render())).toContain('The AI service reached its free limit.');

    TestBed.resetTestingModule();
    getAnalyses.mockReturnValue(throwError(() => ({ status: 0 })));
    const failed = render();
    expect(text(failed)).toContain('could not be loaded');
  });

  it('turns shares without a figure into no segment', () => {
    expect(toSegments(content.composition)).toEqual([{ name: 'Physical gold', sharePercent: 95 }]);
  });
});
