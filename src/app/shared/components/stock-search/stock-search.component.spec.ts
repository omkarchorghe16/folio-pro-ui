import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { rankMatches, companyName } from './stock-matches';
import { StockSearchComponent } from './stock-search.component';

describe('stock matches', () => {
  it('lists an exact ticker before names that only contain the text', () => {
    const matches = rankMatches('tcs', [
      { market: 'us', symbol: 'ABC', name: 'Contcs Holdings' },
      { market: 'us', symbol: 'TCSX', name: 'Other' },
      { market: 'india', symbol: 'TCS', name: 'Tata Consultancy Services' },
    ]);

    expect(matches.map((match) => match.symbol)).toEqual(['TCS', 'TCSX', 'ABC']);
  });

  it('leaves the share class out of a name', () => {
    expect(companyName('NVIDIA Corporation - Common Stock')).toBe('NVIDIA Corporation');
  });
});

describe('StockSearchComponent', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('searches both markets and opens the analysis page of the chosen stock', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(StockSearchComponent);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');

    input.value = 'nvda';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(200);
    http
      .expectOne('/api/us/nasdaq/symbols?query=nvda&limit=8&type=EQUITY')
      .flush([{ symbol: 'NVDA', name: 'NVIDIA Corporation - Common Stock', type: 'EQUITY', exchange: 'NASDAQ' }]);
    http.expectOne('/api/india/nse/symbols?query=nvda&limit=8&type=EQUITY').flush(null, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('NVIDIA Corporation');
    expect(fixture.nativeElement.textContent).toContain('The India stock list could not be searched.');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(navigate).toHaveBeenCalledWith(['/stock', 'us', 'NVDA']);
    vi.advanceTimersByTime(200);
    http.verify();
  });
});
