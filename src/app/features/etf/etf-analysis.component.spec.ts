import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { EtfAnalyses, EtfAnalysisContent } from '../../core/etf/etf.models';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { EtfAnalysisComponent } from './etf-analysis.component';

const content: EtfAnalysisContent = {
  summary: 'SPY tracks the S&P 500.',
  objective: 'Holds the 500 stocks.',
  keyFacts: [{ label: 'Expense ratio', value: '0.09%', note: 'as of 2025' }],
  holdings: [{ name: 'Apple', symbol: 'AAPL', weightPercent: 7.1 }],
  sectors: [{ name: 'Technology', percent: null }],
  performance: { asOf: '2025', returns: [{ period: '1y', percent: null }], risk: [], notes: null },
  drivers: [],
  risks: [{ title: 'Concentration', level: 'HIGH', detail: null }],
  alternatives: [],
  suitability: null,
  taxation: null,
  verdict: null,
  notes: 'Estimates only.',
};

function state(extra: Partial<EtfAnalyses> = {}): EtfAnalyses {
  return {
    market: 'US',
    symbol: 'SPY',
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

describe('EtfAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<EtfAnalysisComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [EtfAnalysisComponent],
      providers: [provideRouter([]), { provide: EtfAnalysisService, useValue: { getAnalyses, requestAnalysis, watchPending } }],
    });
    fixture = TestBed.createComponent(EtfAnalysisComponent);
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('symbol', 'SPY');
    fixture.componentRef.setInput('name', 'SPDR S&P 500');
    fixture.componentRef.setInput('types', ['S&P 500']);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, label: string): void => {
    [...page.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getAnalyses.mockReset();
    requestAnalysis.mockReset();
    watchPending.mockReset();
  });

  it('shows a loading indicator until the saved analysis arrives, then the analysis', () => {
    const saved$ = new Subject<EtfAnalyses>();
    getAnalyses.mockReturnValue(saved$);
    const page = render();

    expect(page.querySelector('app-ai-progress')).not.toBeNull();
    expect(text(page)).toContain('US ETF · in S&P 500');

    saved$.next(state({ analyses: [{ provider: 'GEMINI', model: 'm', generatedAt: new Date().toISOString(), content }] }));
    fixture.detectChanges();

    expect(page.querySelector('app-ai-progress')).toBeNull();
    expect(text(page)).toContain('SPY tracks the S&P 500.');
    expect(text(page)).toMatch(/Apple.*AAPL.*\+\s*7\.1%/);
    // The company name and the ticker open the full analysis of the stock in another tab.
    const links = [...page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')].filter(
      (link) => link.getAttribute('href') === '/stock/us/AAPL',
    );
    expect(links.length).toBe(2);
    expect(text(page)).toContain('Technology—');
    expect(text(page)).toContain('Estimates only.');
    expect(page.querySelector('app-sector-audio')).not.toBeNull();
  });

  it('shows the fundamentals of the holdings and marks the size of each similar ETF', () => {
    getAnalyses.mockReturnValue(
      of(
        state({
          analyses: [
            {
              provider: 'GEMINI',
              model: 'm',
              generatedAt: '2026-12-01T10:00:00Z',
              content: {
                ...content,
                fundamentals: {
                  asOf: 'Dec 2026',
                  assessment: 'Fairly valued.',
                  groups: [{ name: 'Valuation', rating: 'AVERAGE', metrics: [{ label: 'P/E', value: '22', note: '5y avg 19' }] }],
                },
                alternatives: [
                  { name: 'Small Fund', symbol: 'SMF', scale: 'SMALL', aum: '$200M', comparison: 'Cheaper.' },
                  { name: 'Giant Fund', symbol: 'GNT', scale: 'LARGE', aum: '$500B', comparison: null },
                ],
              },
            },
          ],
        }),
      ),
    );
    const page = render();
    const all = page.textContent!.replace(/\s+/g, ' ');

    expect(all).toContain('Fundamentals of the holdings');
    expect(all).toMatch(/P\/E\s*22\s*·\s*5y avg 19/);
    expect(all).toContain('Fairly valued.');
    expect(all).toContain('Small and mid-sized funds first');
    expect(all).toContain('Small · $200M');
    expect(page.querySelectorAll('app-scale-badge .badge.highlight')).toHaveLength(1);
  });

  it('does not call a provider when opened with nothing saved, and says how to write one', () => {
    getAnalyses.mockReturnValue(of(state()));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('No analysis is saved for this ETF');
  });

  it('asks the picked provider with the name and types, and shows progress meanwhile', () => {
    getAnalyses.mockReturnValue(of(state()));
    const sent$ = new Subject<EtfAnalyses>();
    requestAnalysis.mockReturnValue(sent$);
    watchPending.mockReturnValue(new Subject<EtfAnalyses>());
    const page = render();

    click(page, 'Fetch AI');

    expect(text(page)).toContain('Asking the AI to write the analysis');
    expect(requestAnalysis).toHaveBeenCalledWith({ market: 'US', symbol: 'SPY', name: 'SPDR S&P 500', types: ['S&P 500'] }, 'AUTO');

    sent$.next(state({ pending: ['GROQ'] }));
    fixture.detectChanges();

    expect(text(page)).toContain('The AI is writing the analysis');
    // The + beside a ticker asks no provider, and Minimize only puts the report aside, so both stay usable meanwhile.
    const asking = [...page.querySelectorAll('button')].filter((button) => !button.closest('app-add-to-watchlist, app-minimize-button'));
    expect(asking.every((button) => button.disabled)).toBe(true);
  });

  it('shows why a request failed', () => {
    getAnalyses.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Gemini reached its free limit' }] })));
    const page = render();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('The AI service reached its free limit');
  });

  it('never asks for an analysis by itself when nothing is saved: it waits for the Analyse button', () => {
    getAnalyses.mockReset().mockReturnValue(of(state()));
    requestAnalysis.mockReset();
    requestAnalysis.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Busy' }] })));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(page.textContent).toContain('No analysis is saved for this ETF');
    const button = [...page.querySelectorAll<HTMLButtonElement>('.detail-actions .primary')].find((candidate) =>
      candidate.textContent!.includes('Fetch AI'),
    )!;
    button.click();
    fixture.detectChanges();

    expect(requestAnalysis).toHaveBeenCalledTimes(1);
  });
});
