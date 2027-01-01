import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { CompareComponent } from './compare.component';
import { ComparePick } from './compare-source.service';

const etf = (id: string): ComparePick => ({ kind: 'etf', market: 'US', id, ticker: id, name: `${id} fund` });
const providers = [{ provider: 'GEMINI', configured: true }];
const NOTHING = { analyses: [], pending: [], failures: [], providers };
const analysed = (cost: string) => ({
  ...NOTHING,
  analyses: [
    {
      provider: 'GEMINI',
      model: 'm',
      generatedAt: '2026-12-29T10:00:00Z',
      content: {
        summary: 'Tracks an index.',
        objective: null,
        keyFacts: [{ label: 'Expense Ratio', value: cost, note: null }],
        holdings: [],
        sectors: [],
        performance: null,
        drivers: [],
        risks: [],
        alternatives: [],
        suitability: null,
        taxation: null,
        verdict: null,
        notes: null,
      },
    },
  ],
});

describe('CompareComponent', () => {
  let fixture: ComponentFixture<CompareComponent>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const text = () => page().textContent!.replace(/\s+/g, ' ');
  const buttons = (label: string) => [...page().querySelectorAll('button')].filter((button) => button.textContent!.trim() === label);
  const analysisOf = (symbol: string, method = 'GET') =>
    http.expectOne(
      (request) =>
        request.method === method &&
        request.url === '/api/etfs/us/analysis' &&
        (method === 'POST' || request.params.get('symbol') === symbol),
    );

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [CompareComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompareComponent);
    fixture.detectChanges();
  });

  function choose(cheap: object, dear: object): void {
    fixture.componentInstance.showMarket('US');
    fixture.componentInstance.showKind('etf');
    fixture.componentInstance.left.choose(etf('AAA'));
    fixture.componentInstance.right.choose(etf('BBB'));
    analysisOf('AAA').flush(cheap);
    analysisOf('BBB').flush(dear);
    fixture.detectChanges();
  }

  it('puts two saved analyses side by side and marks the better figure', () => {
    choose(analysed('0.09%'), analysed('0.19%'));
    const row = [...page().querySelectorAll('[data-topic="key-facts"] tbody tr')][0];
    expect([...row.children].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      '✓Better: 0.09%',
      'Expense Ratio',
      '0.19%',
    ]);
  });

  it('asks the AI only for a side without a saved analysis, with the ETF types its own page sends', () => {
    choose(analysed('0.09%'), NOTHING);
    expect(text()).toContain('Not analysed yet. Press Fetch AI');
    expect(text()).toContain("This is the saved analysis, the same as on the ETF's own page.");
    // The side with a saved analysis has no button.
    expect(buttons('Fetch AI')).toHaveLength(1);
    buttons('Fetch AI')[0].click();
    fixture.detectChanges();
    // The database is asked again first.
    analysisOf('BBB').flush(NOTHING);
    http
      .expectOne((request) => request.url.endsWith('/etf-catalog/us'))
      .flush({
        market: 'US',
        etfs: [{ id: 5, symbol: 'BBB', favorite: false }],
        categories: [
          { id: 1, kind: 'TYPE', name: 'S&P 500', etfIds: [5] },
          { id: 2, kind: 'TYPE', name: 'Gold', etfIds: [] },
        ],
      });
    fixture.detectChanges();
    const request = analysisOf('BBB', 'POST');
    expect(request.request.body).toEqual({ symbol: 'BBB', name: 'BBB fund', types: ['S&P 500'] });
    expect(buttons('Fetch AI').map((button) => button.disabled)).toEqual([true]);
    request.flush(analysed('0.19%'));
    fixture.detectChanges();
    expect(text()).not.toContain('Not analysed yet');
    expect(text()).toContain('0.19%');
  });

  it('shows an analysis that was saved on another page meanwhile, without asking the AI', () => {
    choose(NOTHING, NOTHING);
    buttons('Fetch AI')[0].click();
    analysisOf('AAA').flush(analysed('0.07%'));
    fixture.detectChanges();
    expect(text()).toContain('0.07%');
    http.expectNone((request) => request.method === 'POST' && request.url.endsWith('/analysis'));
  });

  it('does not ask the AI when the database cannot be read', () => {
    choose(NOTHING, NOTHING);
    buttons('Fetch AI')[0].click();
    analysisOf('AAA').flush({}, { status: 500, statusText: 'x' });
    fixture.detectChanges();
    expect(page().querySelector('[role="alert"]')).not.toBeNull();
    http.expectNone((request) => request.method === 'POST' && request.url.endsWith('/analysis'));
  });

  it('asks for a stock with its sector and the watchlists that hold it', () => {
    const { componentInstance: compare } = fixture;
    const isStock = (method: string) => (request: { method: string; url: string }) =>
      request.method === method && request.url === '/api/stocks/us/analysis';
    compare.showMarket('US');
    compare.left.choose({ kind: 'stock', market: 'US', id: 'CHIP', ticker: 'CHIP', name: 'Chip Makers' });
    http.expectOne(isStock('GET')).flush(NOTHING);
    http.expectOne('/api/market/us').flush({
      rows: [{ symbol: 'CHIP', sector: { value: 'Technology' }, industry: { value: 'Semiconductors' } }],
      refreshing: [],
    });
    compare.left.fetchAi();
    http.expectOne(isStock('GET')).flush(NOTHING);
    http
      .expectOne((request) => request.url.endsWith('/api/v1/watchlists'))
      .flush([
        { name: 'AI chips', items: [{ symbol: 'chip' }] },
        { name: 'Banks', items: [{ symbol: 'BANK' }] },
      ]);
    expect(http.expectOne(isStock('POST')).request.body).toEqual({
      symbol: 'CHIP',
      name: 'Chip Makers',
      sector: 'Technology',
      industry: 'Semiconductors',
      watchlists: 'AI chips',
    });
  });

  it('shows the saved market values, and says so when they cannot be loaded', () => {
    choose(NOTHING, NOTHING);
    const [first, second] = http.match('/api/market/us');
    first.flush({ rows: [{ symbol: 'AAA', price: { value: 612.5, source: 'Finnhub' } }], refreshing: [] });
    second.flush({}, { status: 500, statusText: 'x' });
    fixture.detectChanges();
    expect(page().querySelector('[data-topic="figures"]')?.textContent).toContain('$612.50');
    expect(text()).toContain('The latest figures could not be loaded.');
  });

  it('empties both sides when the country changes', () => {
    choose(NOTHING, NOTHING);
    buttons('India')[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.left.pick()).toBeNull();
    expect(text()).toContain('Nothing to compare yet');
  });

  it('says what is compared and refuses another kind or country', () => {
    const { componentInstance: compare } = fixture;
    compare.showKind('etf');
    compare.showMarket('US');
    fixture.detectChanges();
    expect(text()).toContain('Only US ETFs are compared with each other.');
    compare.choose(compare.left, { ...etf('AAA'), kind: 'stock' });
    compare.choose(compare.left, { ...etf('AAA'), market: 'India' });
    expect(compare.left.pick()).toBeNull();
    compare.choose(compare.left, etf('AAA'));
    expect(compare.left.pick()?.id).toBe('AAA');
  });

  const tabNames = () => [...page().querySelectorAll('[role="tab"]')].map((tab) => tab.textContent!.trim());

  it('offers coins in the US only and mutual funds in India only', () => {
    buttons('US')[0].click();
    fixture.detectChanges();
    expect(tabNames()).toEqual(['Stocks', 'ETFs', 'Crypto']);
    expect(buttons('US')[0].getAttribute('aria-pressed')).toBe('true');
    buttons('India')[0].click();
    fixture.detectChanges();
    expect(tabNames()).toEqual(['Stocks', 'ETFs', 'Mutual funds']);
  });

  it('keeps the open tab when the other country has it, else opens Stocks', () => {
    const { componentInstance: compare } = fixture;
    compare.showMarket('US');
    compare.showKind('etf');
    compare.showMarket('India');
    expect(compare.kind()).toBe('etf');
    compare.showKind('fund');
    compare.showMarket('US');
    expect(compare.kind()).toBe('stock');
    compare.showMarket('India');
    expect(compare.kind()).toBe('stock');
  });

  it('leaves out a kind whose page the role may not open', () => {
    fixture.componentInstance.showMarket('US');
    TestBed.inject(FeatureFlagsService).features.set([{ key: 'crypto', label: 'Crypto', isEnabled: false }]);
    fixture.detectChanges();
    expect(tabNames()).toEqual(['Stocks', 'ETFs']);
  });
});
