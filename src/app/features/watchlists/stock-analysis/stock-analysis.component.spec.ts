import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { StockAnalyses, StockAnalysisContent, StockSubject } from '../../../core/watchlists/stock-analysis.models';
import { StockAnalysisService } from '../../../core/watchlists/stock-analysis.service';
import { StockAnalysisComponent } from './stock-analysis.component';

const content: StockAnalysisContent = {
  summary: 'Apple sells iPhones and services.',
  business: 'Phones, Macs and services.',
  keyFacts: [{ label: 'P/E', value: '30', note: 'FY2025' }],
  segments: [{ name: 'iPhone', percent: null }],
  performance: null,
  strengths: ['Brand'],
  weaknesses: [],
  drivers: [],
  risks: [{ title: 'China', level: 'HIGH', detail: null }],
  peers: [],
  valuation: null,
  outlook: 'Steady.',
  verdict: null,
  notes: 'Estimates only.',
};
const subject: StockSubject = { market: 'US', symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology', industry: null, watchlists: null };

function state(extra: Partial<StockAnalyses> = {}): StockAnalyses {
  return {
    market: 'US',
    symbol: 'AAPL',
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

describe('StockAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<StockAnalysisComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [StockAnalysisComponent],
      providers: [provideRouter([]), { provide: StockAnalysisService, useValue: { getAnalyses, requestAnalysis, watchPending } }],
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
    expect(text(page)).toContain('iPhone —');
    expect(text(page)).toContain('Estimates only.');
  });

  it('shows the fundamentals and marks the size of each peer, small and mid-sized ones highlighted', () => {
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
                  asOf: 'FY2025',
                  assessment: 'Profitable and cash rich.',
                  groups: [{ name: 'Profitability', rating: 'STRONG', metrics: [{ label: 'ROE', value: '150%', note: 'peers 20%' }] }],
                },
                peers: [
                  {
                    name: 'Small Co',
                    symbol: 'SMC',
                    scale: 'SMALL',
                    marketCap: '$1.2B',
                    niche: 'wearable health',
                    peRatio: '18.4',
                    comparison: 'Faster growth.',
                  },
                  { name: 'Big Co', symbol: 'BIG', scale: 'LARGE', marketCap: '$300B', comparison: null },
                  { name: 'Old Peer', symbol: null, comparison: null },
                ],
              },
            },
          ],
        }),
      ),
    );
    const page = render();

    expect(text(page)).toContain('Fundamentals: the numbers');
    expect(text(page)).toContain('Profitability');
    expect(text(page)).toMatch(/ROE\s*150%\s*·\s*peers 20%/);
    expect(text(page)).toContain('Companies in the same niche');
    expect(text(page)).toMatch(/P\/E 18\.4\s*· wearable health/);
    expect(text(page).match(/P\/E 18/g)).toHaveLength(1);
    expect(text(page)).toContain('Small · $1.2B');
    expect(text(page)).toContain('Large · $300B');
    expect(page.querySelectorAll('app-scale-badge .badge.highlight')).toHaveLength(1);
    expect(page.querySelectorAll('app-scale-badge .badge')).toHaveLength(2);
  });

  it('offers to read the report aloud and shows the order book with its history as bars', () => {
    const orderBook = {
      amount: 475000,
      asOf: 'FY2026',
      history: [
        { period: 'FY2025', amount: 237500 },
        { period: 'FY2026', amount: 475000 },
      ],
      yearsOfRevenue: 1.5,
      percentOfMarketValue: 90,
      note: '',
    };
    getAnalyses.mockReturnValue(
      of(
        state({
          analyses: [{ provider: 'GEMINI', model: 'm', generatedAt: '2026-12-01T10:00:00Z', content: { ...content, orderBook } }],
        }),
      ),
    );
    const page = render();

    expect(page.querySelector('app-sector-audio')).not.toBeNull();
    const card = page.querySelector('app-order-book-card')!;
    expect(card.textContent).toContain('billion');
    expect(card.textContent).toContain('1.5×');
    expect([...card.querySelectorAll<HTMLElement>('.history .meter span')].map((bar) => bar.style.width)).toEqual(['50%', '100%']);
  });

  it('shows an analysis saved before fundamentals existed without that section', () => {
    getAnalyses.mockReturnValue(
      of(state({ analyses: [{ provider: 'GEMINI', model: 'm', generatedAt: '2026-12-01T10:00:00Z', content }] })),
    );
    const page = render();

    expect(text(page)).not.toContain('Fundamentals: the numbers');
    expect(text(page)).toContain('Apple sells iPhones and services.');
  });

  it('does not ask a provider when nothing is saved; the Analyse button does, and progress shows', () => {
    getAnalyses.mockReturnValue(of(state()));
    const sent$ = new Subject<StockAnalyses>();
    requestAnalysis.mockReturnValue(sent$);
    watchPending.mockReturnValue(new Subject<StockAnalyses>());
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('Not analysed yet');

    page.querySelector<HTMLButtonElement>('.detail-actions .primary')!.click();
    fixture.detectChanges();
    expect(requestAnalysis).toHaveBeenCalledTimes(1);
    expect(text(page)).toContain('Asking the AI to write the analysis');

    sent$.next(state({ pending: ['GEMINI'] }));
    fixture.detectChanges();

    expect(text(page)).toContain('The AI is writing the analysis');
    expect(requestAnalysis).toHaveBeenCalledTimes(1);
  });

  it('does not ask again after a failure, and shows why', () => {
    getAnalyses.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Gemini reached its free limit' }] })));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('The AI service reached its free limit');
  });

  it('says when no provider has an API key instead of asking', () => {
    getAnalyses.mockReturnValue(of(state({ providers: [{ provider: 'GEMINI', configured: false }] })));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('No AI provider is available');
  });
});
