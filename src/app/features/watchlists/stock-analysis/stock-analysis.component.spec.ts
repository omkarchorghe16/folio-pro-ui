import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { StockAnalyses, StockAnalysisContent, StockSubject } from '../../../core/watchlists/stock-analysis.models';
import { StockAnalysisService } from '../../../core/watchlists/stock-analysis.service';
import { StockAnalysisComponent } from './stock-analysis.component';

const content: StockAnalysisContent = {
  summary: 'Apple sells iPhones and services.', business: 'Phones, Macs and services.',
  keyFacts: [{ label: 'P/E', value: '30', note: 'FY2025' }], segments: [{ name: 'iPhone', percent: null }],
  performance: null, strengths: ['Brand'], weaknesses: [], drivers: [],
  risks: [{ title: 'China', level: 'HIGH', detail: null }], peers: [], valuation: null, outlook: 'Steady.',
  verdict: null, notes: 'Estimates only.',
};
const subject: StockSubject = { market: 'US', symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology', industry: null };

function state(extra: Partial<StockAnalyses> = {}): StockAnalyses {
  return {
    market: 'US', symbol: 'AAPL', analyses: [], pending: [], failures: [],
    providers: [{ provider: 'GEMINI', configured: true }, { provider: 'GROQ', configured: true }], ...extra,
  };
}

describe('StockAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<StockAnalysisComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [StockAnalysisComponent],
      providers: [{ provide: StockAnalysisService, useValue: { getAnalyses, requestAnalysis, watchPending } }],
    });
    fixture = TestBed.createComponent(StockAnalysisComponent);
    fixture.componentRef.setInput('subject', subject);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');

  beforeEach(() => {
    getAnalyses.mockReset();
    requestAnalysis.mockReset();
    watchPending.mockReset();
  });

  it('shows the saved analysis and when it was last updated, without calling a provider', () => {
    const saved$ = new Subject<StockAnalyses>();
    getAnalyses.mockReturnValue(saved$);
    const page = render();
    expect(page.querySelector('app-ai-progress')).not.toBeNull();

    saved$.next(state({ analyses: [{ provider: 'GEMINI', model: 'm', generatedAt: '2026-12-01T10:00:00Z', content }] }));
    fixture.detectChanges();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('Last updated');
    expect(text(page)).toContain('01 Dec 2026');
    expect(text(page)).toContain('by Gemini');
    expect(text(page)).toContain('Apple sells iPhones and services.');
    expect(text(page)).toContain('iPhone—');
    expect(text(page)).toContain('Estimates only.');
  });

  it('asks Gemini (then Groq) once when nothing is saved, and shows progress', () => {
    getAnalyses.mockReturnValue(of(state()));
    const sent$ = new Subject<StockAnalyses>();
    requestAnalysis.mockReturnValue(sent$);
    watchPending.mockReturnValue(new Subject<StockAnalyses>());
    const page = render();

    expect(requestAnalysis).toHaveBeenCalledTimes(1);
    expect(requestAnalysis).toHaveBeenCalledWith(subject, 'AUTO');
    expect(text(page)).toContain('Asking Gemini to write the analysis');

    sent$.next(state({ pending: ['GEMINI'] }));
    fixture.detectChanges();

    expect(text(page)).toContain('Gemini is writing the analysis');
    expect(requestAnalysis).toHaveBeenCalledTimes(1);
  });

  it('does not ask again after a failure, and shows why', () => {
    getAnalyses.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Gemini reached its free limit' }] })));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Gemini reached its free limit');
  });

  it('says when no provider has an API key instead of asking', () => {
    getAnalyses.mockReturnValue(of(state({ providers: [{ provider: 'GEMINI', configured: false }] })));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('No AI provider is set up');
  });
});
