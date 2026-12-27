import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistGroup, WatchlistItem } from '../../../core/portfolio/wealth.models';
import { AddStocksDialogComponent } from './add-stocks-dialog.component';

const group = (market: 'US' | 'India', items: WatchlistItem[] = []): WatchlistGroup => ({
  id: '1',
  name: 'Ideas',
  market,
  currency: market === 'US' ? 'USD' : 'INR',
  items,
});

describe('AddStocksDialogComponent', () => {
  const usSearch = vi.fn();
  const nseSearch = vi.fn();
  let fixture: ComponentFixture<AddStocksDialogComponent>;
  let component: AddStocksDialogComponent;
  let page: HTMLElement;
  let saved: WatchlistItem[][];
  let closed: number;

  function render(market: 'US' | 'India' = 'US', items: WatchlistItem[] = [], others: WatchlistGroup[] = []): void {
    TestBed.configureTestingModule({
      imports: [AddStocksDialogComponent],
      providers: [
        { provide: UsSymbolsService, useValue: { search: usSearch } },
        { provide: NseSymbolsService, useValue: { search: nseSearch } },
      ],
    });
    fixture = TestBed.createComponent(AddStocksDialogComponent);
    component = fixture.componentInstance;
    component.market = market;
    component.watchlist = group(market, items);
    component.watchlists = others;
    saved = [];
    closed = 0;
    component.save.subscribe((stocks) => saved.push(stocks));
    component.closed.subscribe(() => closed++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const type = (text: string): void => {
    const input = page.querySelector<HTMLInputElement>('#stock-search')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const addFromInput = (): void => {
    component.addStockFromInput(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };
  const press = (label: string): void => {
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim().startsWith(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    usSearch.mockReset().mockReturnValue(of([]));
    nseSearch.mockReset().mockReturnValue(of([]));
  });
  afterEach(() => vi.useRealTimers());

  it('is labelled, names the list and starts with nothing to add', () => {
    render();
    expect(page.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby')).toBe('add-stocks-title');
    expect(page.querySelector('.eyebrow')?.textContent).toBe('Ideas');
    expect(page.textContent).toContain('No stocks added yet.');
    expect(page.textContent).toContain('0 selected');
    const save = [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Save')!;
    expect(save.disabled).toBe(false);
  });

  it('says what is missing when Save is pressed with nothing staged, and does not emit', () => {
    render();
    const saved: unknown[] = [];
    component.save.subscribe((stocks) => saved.push(stocks));
    [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Save')!.click();
    fixture.detectChanges();
    expect(saved).toEqual([]);
    expect(page.querySelector('.modal-error')?.textContent).toContain('Add at least one stock before saving.');
  });

  it('searches the US list after a pause and stages a picked suggestion', () => {
    usSearch.mockReturnValue(
      of([
        { symbol: 'AAPL', name: 'Apple Inc.', type: 'EQUITY' },
        { symbol: 'SPY', name: 'SPDR S&P 500', type: 'ETF' },
      ]),
    );
    render();
    type('app');
    expect(usSearch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
    expect(usSearch).toHaveBeenCalledWith('app', 20);
    expect(page.textContent).toContain('Matching US symbols');
    expect(page.textContent!.replace(/\s+/g, ' ')).toContain('SPDR S&P 500 · ETF');
    press('AAPL');
    expect(component.stagedStocks().map((stock) => stock.symbol)).toEqual(['AAPL']);
    expect(page.querySelector<HTMLInputElement>('#stock-search')!.value).toBe('');
    expect(page.textContent).toContain('1 selected');
  });

  it('names BSE for a company that is only there, and does not save that note', () => {
    nseSearch.mockReturnValue(of([{ symbol: 'COSMOFE', name: 'Cosmo Ferrites', type: 'EQUITY', exchange: 'BSE' }]));
    render('India');
    type('cosmo');
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
    expect(page.textContent!.replace(/\s+/g, ' ')).toContain('Cosmo Ferrites · BSE');
    press('COSMOFE');
    expect(component.stagedStocks()[0]).not.toHaveProperty('onlyOnBse');
  });

  it('searches the India list on India and marks ETFs', () => {
    nseSearch.mockReturnValue(of([{ symbol: 'NIFTYBEES', name: 'Nippon Nifty BeES', type: 'ETF' }]));
    render('India');
    type('nifty');
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
    expect(nseSearch).toHaveBeenCalledWith('nifty', 20);
    expect(usSearch).not.toHaveBeenCalled();
    expect(page.textContent).toContain('Matching India symbols');
    press('NIFTYBEES');
    expect(component.stagedStocks()[0].assetType).toBe('ETF');
  });

  it('says when nothing matches, and why when the search fails', () => {
    render();
    type('zzzz');
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
    expect(page.textContent).toContain('No US symbols match “zzzz”.');
    usSearch.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    type('qqqq');
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
    expect(page.querySelector('.modal-error')?.textContent).toContain('has not been downloaded yet');
  });

  it('shows a match that is already in the list or staged as added, with nothing to press', () => {
    usSearch.mockReturnValue(
      of([
        { symbol: 'AAPL', name: 'Apple', type: 'EQUITY' },
        { symbol: 'MSFT', name: 'Microsoft', type: 'EQUITY' },
      ]),
    );
    render('US', [{ symbol: 'AAPL', name: 'Apple' }]);
    const search = (text: string): string[] => {
      type(text);
      vi.advanceTimersByTime(260);
      fixture.detectChanges();
      return [...page.querySelectorAll('.suggestion-item')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim());
    };
    expect(search('a')).toEqual(['AAPLApple ✓ Already in this watchlist', 'MSFTMicrosoft ＋ Add']);
    expect(page.querySelectorAll('button.suggestion-item')).toHaveLength(1);
    expect(page.textContent).not.toContain('symbols match');
    press('MSFT');
    expect(search('ms')[1]).toBe('MSFTMicrosoft ✓ Selected below');
    expect(page.querySelector('button.suggestion-item')).toBeNull();
  });

  it('stages a typed ticker in capitals without spaces, and refuses odd text', () => {
    render();
    type('brk b');
    addFromInput();
    expect(component.stagedStocks().map((stock) => stock.symbol)).toEqual(['BRKB']);
    type('not a ticker !!');
    addFromInput();
    expect(page.querySelector('.modal-error')?.textContent).toContain('Enter a ticker symbol');
    expect(component.stagedStocks().length).toBe(1);
  });

  it('recognizes a stock of another list by symbol or name', () => {
    render('US', [], [group('US', [{ symbol: 'NVDA', name: 'NVIDIA Corporation' }])]);
    type('nvidia corporation');
    addFromInput();
    expect(component.stagedStocks().map((stock) => stock.symbol)).toEqual(['NVDA']);
  });

  it('refuses a duplicate, and on India ignores the .NS suffix', () => {
    render('India', [{ symbol: 'INFY.NS', name: 'Infosys' }]);
    type('INFY');
    addFromInput();
    expect(component.stagedStocks()).toEqual([]);
    expect(page.querySelector('.modal-error')?.textContent).toContain('already in this watchlist');
    type('tcs');
    addFromInput();
    type('TCS.NS');
    addFromInput();
    expect(component.stagedStocks().length).toBe(1);
  });

  it('ignores an empty entry and removes a staged stock', () => {
    render();
    type('  ');
    addFromInput();
    expect(component.stagedStocks()).toEqual([]);
    expect(component.message()).toContain('Type a stock name or ticker');
    type('aapl');
    addFromInput();
    type('msft');
    addFromInput();
    press('Remove');
    expect(component.stagedStocks().map((stock) => stock.symbol)).toEqual(['MSFT']);
  });

  it('saves the staged stocks, shows Saving…, and shows a failure the page reports', () => {
    render();
    type('aapl');
    addFromInput();
    press('Save 1 stock');
    expect(saved).toHaveLength(1);
    expect(saved[0].map((stock) => stock.symbol)).toEqual(['AAPL']);
    fixture.componentRef.setInput('saving', true);
    fixture.detectChanges();
    expect(page.textContent).toContain('Saving…');
    fixture.componentRef.setInput('saveError', 'Nothing was saved.');
    fixture.detectChanges();
    expect(page.querySelector('.modal-error')?.textContent).toContain('Nothing was saved.');
  });

  it('closes from Cancel, the × button, the backdrop and Escape, but not from a click inside', () => {
    render();
    press('Cancel');
    page.querySelector<HTMLButtonElement>('.modal-close')!.click();
    page.querySelector<HTMLElement>('.modal-backdrop')!.click();
    page.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toBe(4);
    page.querySelector<HTMLElement>('[role="dialog"]')!.click();
    expect(closed).toBe(4);
  });
});
