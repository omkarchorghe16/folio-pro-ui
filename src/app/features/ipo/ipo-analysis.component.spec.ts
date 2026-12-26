import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { IpoAnalyses, IpoAnalysis, IpoListing } from '../../core/ipo/ipo.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { IpoAnalysisComponent } from './ipo-analysis.component';

const LISTING: IpoListing = { market: 'India', id: 'acme-ipo', name: 'Acme Pumps', status: 'open', date: '2099-12-08', currency: 'INR' };

function analysis(provider: 'GEMINI' | 'GROQ', extra: Partial<IpoAnalysis['content']> = {}): IpoAnalysis {
  return {
    provider,
    model: `${provider.toLowerCase()}-model`,
    generatedAt: new Date().toISOString(),
    content: {
      summary: 'A maker of pumps.',
      businessModel: 'Sells pumps to farms.',
      highlights: [{ label: 'Revenue', value: 'INR 120 crore', note: null }],
      useOfProceeds: [{ purpose: 'Repay debt', sharePercent: 40, detail: null }],
      strengths: [{ title: 'Brand', detail: null }],
      risks: [{ title: 'Few customers', level: 'HIGH', detail: 'Top 3 are 70% of sales' }],
      peers: [{ name: 'Kirloskar', symbol: 'KIRLOSENG', comparison: 'Trades at 25x earnings' }],
      valuation: { assessment: 'EXPENSIVE', reasoning: 'Above peers' },
      redFlags: ['Promoter selling'],
      checklist: ['Read the RHP'],
      verdict: { riskLevel: 'VERY_HIGH', suitedFor: 'Experienced investors', reasoning: 'Small issuer' },
      notes: null,
      ...extra,
    },
  };
}

function state(overrides: Partial<IpoAnalyses> = {}): IpoAnalyses {
  return {
    market: 'INDIA',
    id: 'acme-ipo',
    analyses: [],
    pending: [],
    failures: [],
    providers: [
      { provider: 'GEMINI', configured: true },
      { provider: 'GROQ', configured: true },
    ],
    ...overrides,
  };
}

describe('IpoAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<IpoAnalysisComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [IpoAnalysisComponent],
      providers: [provideRouter([]), { provide: IpoService, useValue: { getAnalyses, requestAnalysis, watchPending } }],
    });
    fixture = TestBed.createComponent(IpoAnalysisComponent);
    fixture.componentRef.setInput('listing', LISTING);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, label: string): void => {
    [...page.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getAnalyses.mockReset().mockReturnValue(of(state()));
    requestAnalysis.mockReset();
    watchPending.mockReset().mockReturnValue(of());
  });

  it('shows a saved analysis without calling an AI provider', () => {
    getAnalyses.mockReturnValue(of(state({ analyses: [analysis('GEMINI')] })));

    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('A maker of pumps.');
    expect(text(page)).toContain('Few customers');
    expect(text(page)).toContain('Kirloskar');
    expect(text(page)).toContain('VERY HIGH');
    expect(text(page)).toContain('by Gemini');
    expect(text(page)).toContain('Not investment advice');
  });

  it('does not ask for an analysis by itself when none is saved', () => {
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('No analysis is saved for this IPO');
  });

  it('asks the picked provider and follows the request until it is written', () => {
    const writing = new Subject<IpoAnalyses>();
    requestAnalysis.mockReturnValue(of(state({ pending: ['GROQ'] })));
    watchPending.mockReturnValue(writing);
    const page = render();

    click(page, 'Fetch AI');

    expect(requestAnalysis).toHaveBeenCalledWith(LISTING, 'AUTO');
    expect(text(page)).toContain('The AI is writing the analysis');
    writing.next(state({ analyses: [analysis('GROQ')] }));
    fixture.detectChanges();
    expect(text(page)).not.toContain('is writing the analysis');
    expect(text(page)).toContain('A maker of pumps.');
  });

  it('names a provider limit the service reports', () => {
    requestAnalysis.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 429, error: { detail: 'Gemini reached its free limit.' } })),
    );
    const page = render();

    click(page, 'Fetch AI');

    expect(text(page)).toContain('A new analysis could not be requested. The AI service reached its free limit.');
  });

  it('shows why the last request gave nothing and keeps the saved analysis', () => {
    getAnalyses.mockReturnValue(
      of(
        state({
          analyses: [analysis('GEMINI')],
          failures: [{ provider: 'GROQ', message: 'Groq is busy' }],
        }),
      ),
    );

    const page = render();

    expect(text(page)).toContain('The AI service is busy.');
    expect(text(page)).toContain('A maker of pumps.');
  });

  it('offers to read a saved analysis aloud, and not before there is one', () => {
    const page = render();
    expect(text(page)).not.toContain('Listen');
    expect(page.querySelector('app-sector-audio')).toBeNull();

    TestBed.resetTestingModule();
    getAnalyses.mockReturnValue(of(state({ analyses: [analysis('GEMINI')] })));
    const withAnalysis = render();

    expect(withAnalysis.querySelector('app-sector-audio')).not.toBeNull();
    // The report the voice reads holds the analysis, and only that.
    const report = withAnalysis.querySelector('app-sector-audio')!.closest('section')!.querySelector('.ipo-cards')!;
    expect(report.textContent).toContain('A maker of pumps.');
  });
});
