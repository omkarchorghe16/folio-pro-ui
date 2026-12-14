import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { IndiaMarketService } from '../../core/market/india-market.service';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { UsMarketService } from '../../core/market/us-market.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { StockAnalysisService } from '../../core/watchlists/stock-analysis.service';
import { WatchlistsService } from '../../core/watchlists/watchlists.service';
import { StockPageComponent } from './stock-page.component';

describe('StockPageComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const row = {
    symbol: 'NVDA', price: { value: 120, source: 'Finnhub' }, sector: { value: 'Technology', source: 'FMP' },
    week52Low: { value: 80, source: 'FMP' }, week52High: { value: 160, source: 'FMP' },
    peRatio: { value: 41, source: 'FMP' },
  };

  function render(symbol: string, listed: boolean): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ market: 'us', symbol })) } },
        { provide: UsSymbolsService, useValue: { search: () => of(listed
          ? [{ symbol: 'NVDA', name: 'NVIDIA Corporation - Common Stock', type: 'EQUITY', exchange: 'NASDAQ' }] : []) } },
        { provide: NseSymbolsService, useValue: {} },
        { provide: UsMarketService, useValue: { watchMarketData: () => of({ rows: listed ? [row] : [], refreshing: [] }) } },
        { provide: IndiaMarketService, useValue: {} },
        { provide: WatchlistsService, useValue: { getWatchlists: () => of(listed
          ? [{ name: 'Chips', items: [{ symbol: 'NVDA', name: 'NVIDIA' }] }] : []) } },
        { provide: StockAnalysisService, useValue: { getAnalyses, requestAnalysis } },
      ],
    });
    const fixture = TestBed.createComponent(StockPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    getAnalyses.mockReset().mockReturnValue(of({
      market: 'US', symbol: 'NVDA', pending: [], failures: [], providers: [],
      analyses: [{
        provider: 'GEMINI', model: 'm', generatedAt: '2026-12-01T10:00:00Z',
        content: {
          summary: 'Designs chips.', business: null, keyFacts: [], segments: [], performance: null, strengths: [],
          weaknesses: [], drivers: [], risks: [], peers: [], valuation: null, outlook: null, verdict: null, notes: null,
        },
      }],
    }));
    requestAnalysis.mockReset();
  });

  it('shows the saved values, the watchlists and the saved analysis without calling a provider', () => {
    const page = render('nvda', true);

    expect(page.textContent).toContain('NVIDIA');
    expect(page.textContent).toContain('Chips');
    expect(page.textContent).toContain('$120.00');
    expect(page.textContent).toContain('52 weeks');
    expect(page.textContent).toContain('Designs chips.');
    expect(getAnalyses).toHaveBeenCalledWith(expect.objectContaining({ symbol: 'NVDA', sector: 'Technology' }));
    expect(requestAnalysis).not.toHaveBeenCalled();
  });

  it('does not analyse a ticker that nothing knows', () => {
    const page = render('NOPE', false);

    expect(page.textContent).toContain('it is not analysed');
    expect(getAnalyses).not.toHaveBeenCalled();
  });
});
