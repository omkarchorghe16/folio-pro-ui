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

  it('asks the AI only for the side whose Fetch AI is pressed', () => {
    choose(analysed('0.09%'), NOTHING);
    expect(text()).toContain('Not analysed yet. Press Fetch AI');
    buttons('Fetch AI')[1].click();
    fixture.detectChanges();
    const request = analysisOf('BBB', 'POST');
    expect(request.request.body.symbol).toBe('BBB');
    expect(buttons('Fetch AI').map((button) => button.disabled)).toEqual([false, true]);
    request.flush(analysed('0.19%'));
    fixture.detectChanges();
    expect(text()).not.toContain('Not analysed yet');
    expect(text()).toContain('0.19%');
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

  it('has mutual funds for India only and no country for coins', () => {
    fixture.componentInstance.showKind('fund');
    fixture.detectChanges();
    expect(buttons('US')[0].disabled).toBe(true);
    expect(fixture.componentInstance.market()).toBe('India');
    fixture.componentInstance.showKind('crypto');
    fixture.detectChanges();
    expect(buttons('US')).toHaveLength(0);
  });

  it('leaves out a kind whose page the role may not open', () => {
    TestBed.inject(FeatureFlagsService).features.set([{ key: 'crypto', label: 'Crypto', isEnabled: false }]);
    fixture.detectChanges();
    expect([...page().querySelectorAll('[role="tab"]')].map((tab) => tab.textContent!.trim())).toEqual(['Stocks', 'ETFs', 'Mutual funds']);
  });
});
