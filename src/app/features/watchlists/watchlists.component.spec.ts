import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { WatchlistColumnPreferencesService } from '../../core/watchlists/watchlist-column-preferences.service';
import { IndiaMarketService } from '../../core/market/india-market.service';
import { UsMarketService } from '../../core/market/us-market.service';
import { ApiWatchlist, WatchlistsService } from '../../core/watchlists/watchlists.service';
import { StockAnalysisService } from '../../core/watchlists/stock-analysis.service';
import { FAVORITE_SYMBOLS_STORAGE_KEY } from './stored-favorites';
import { WatchlistsComponent } from './watchlists.component';

const watchlists: ApiWatchlist[] = [
  {
    id: 1,
    name: 'TOP',
    market: 'US',
    currency: 'USD',
    userId: 1,
    isFavorite: false,
    items: [
      { id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false },
      { id: 2, symbol: 'MSFT', name: 'Microsoft', isFavorite: true },
    ],
  },
];

describe('WatchlistsComponent', () => {
  // The user ID of every call is the signed-in account.
  beforeEach(() => sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 1 })));
  afterEach(() => sessionStorage.removeItem('folio-session'));

  let page: ComponentFixture<WatchlistsComponent>;
  const setStockFavorite = vi.fn();
  const watchMarketData = vi.fn();
  const getStockAnalyses = vi.fn();
  const getEtfAnalyses = vi.fn();
  const requestEtfAnalysis = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    setStockFavorite.mockReset().mockReturnValue(of(undefined));
    watchMarketData.mockReset().mockReturnValue(
      of({
        rows: [{ symbol: 'AAPL', price: { value: 310.5, source: 'Finnhub' } }],
        refreshing: [],
      }),
    );
  });

  function render(lists: ApiWatchlist[] = watchlists, extra: Record<string, unknown> = {}, columnKeys: string[] = []): HTMLElement {
    TestBed.configureTestingModule({
      imports: [WatchlistsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { market: 'US' } }, data: of({ market: 'US' }) } },
        { provide: UsMarketService, useValue: { watchMarketData } },
        { provide: IndiaMarketService, useValue: { watchMarketData: vi.fn() } },
        { provide: WatchlistsService, useValue: { getWatchlists: () => of(lists), setStockFavorite, ...extra } },
        { provide: StockAnalysisService, useValue: { getAnalyses: getStockAnalyses, requestAnalysis: vi.fn(), watchPending: vi.fn() } },
        {
          provide: EtfAnalysisService,
          useValue: { getAnalyses: getEtfAnalyses, requestAnalysis: requestEtfAnalysis, watchPending: vi.fn() },
        },
        {
          provide: WatchlistColumnPreferencesService,
          useValue: {
            getPreferences: () =>
              of({
                columns: columnKeys.map((columnKey, index) => ({ columnKey, displayOrder: index + 1 })),
              }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(WatchlistsComponent);
    fixture.detectChanges();
    page = fixture;
    return fixture.nativeElement as HTMLElement;
  }

  const star = (page: HTMLElement, label: string): HTMLButtonElement =>
    page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

  it('asks once for the selected list and shows the merged data', () => {
    const page = render();

    expect(watchMarketData.mock.calls).toEqual([[['AAPL', 'MSFT'], true]]);
    expect(page.textContent).toContain('310.50');
  });

  it('says when US market data cannot be loaded', () => {
    watchMarketData.mockReturnValue(throwError(() => new Error('offline')));

    expect(render().textContent).toContain('US market data could not be loaded.');
  });

  it('shows a generic notice, not the provider message, while Tapetide is paused', () => {
    TestBed.configureTestingModule({
      imports: [WatchlistsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { market: 'US' } }, data: of({ market: 'US' }) } },
        { provide: UsMarketService, useValue: { watchMarketData } },
        { provide: IndiaMarketService, useValue: { watchMarketData: vi.fn() } },
        { provide: WatchlistsService, useValue: { getWatchlists: () => of(watchlists), setStockFavorite } },
        { provide: WatchlistColumnPreferencesService, useValue: { getPreferences: () => of({ columns: [] }) } },
      ],
    });
    const component = TestBed.createComponent(WatchlistsComponent).componentInstance;
    component.selectedMarket = 'India';
    component.tapetideStatus.set({
      available: false,
      pausedUntil: '2026-12-07T18:47:00Z',
      reason: 'Your free Tapetide access is now over.',
    });

    expect(component.tapetidePauseNotice).toContain('will refresh after 08 Dec 2026');
    expect(component.tapetidePauseNotice).not.toContain('Tapetide');
    expect(component.tapetidePauseNotice).not.toContain('free');
  });

  it('shows the favorites saved in the database', () => {
    const page = render();

    expect(star(page, 'Remove MSFT from favorites')).toBeTruthy();
    expect(star(page, 'Add AAPL to favorites')).toBeTruthy();
  });

  it('saves a new favorite', () => {
    const page = render();

    star(page, 'Add AAPL to favorites').click();

    expect(setStockFavorite).toHaveBeenCalledWith('US', 'AAPL', true, 1);
  });

  it('puts the star back and says so when saving fails', () => {
    setStockFavorite.mockReturnValue(throwError(() => new Error('offline')));
    const page = render();

    star(page, 'Add AAPL to favorites').click();
    TestBed.tick();

    expect(star(page, 'Add AAPL to favorites')).toBeTruthy();
    expect(page.textContent).toContain('The favorite for AAPL could not be saved.');
  });

  it('moves browser favorites to the database and then forgets them', () => {
    localStorage.setItem(FAVORITE_SYMBOLS_STORAGE_KEY, JSON.stringify({ US: ['AAPL', 'GONE'] }));

    render();

    expect(setStockFavorite.mock.calls).toEqual([['US', 'AAPL', true, 1]]);
    expect(localStorage.getItem(FAVORITE_SYMBOLS_STORAGE_KEY)).toBeNull();
  });

  it('keeps browser favorites when they cannot be saved', () => {
    setStockFavorite.mockReturnValue(throwError(() => new Error('offline')));
    localStorage.setItem(FAVORITE_SYMBOLS_STORAGE_KEY, JSON.stringify({ US: ['AAPL'] }));

    render();

    expect(localStorage.getItem(FAVORITE_SYMBOLS_STORAGE_KEY)).toContain('AAPL');
  });

  describe('watchlist dropdown order', () => {
    const lists: ApiWatchlist[] = ['One', 'Two', 'Three'].map((name, index) => ({
      id: index + 1,
      name,
      market: 'US',
      currency: 'USD',
      userId: 1,
      isFavorite: false,
      items: [],
    }));
    const saveWatchlistOrder = vi.fn();
    const setFavorite = vi.fn();

    const rows = (root: HTMLElement): string[] =>
      [...root.querySelectorAll('.watchlist-option-row .option-name')].map((row) => row.textContent!.trim());

    function openDropdown(): HTMLElement {
      const root = render(lists, { saveWatchlistOrder, setFavorite });
      root.querySelector<HTMLButtonElement>('#watchlist-select')!.click();
      page.detectChanges();
      return root;
    }

    const press = (root: HTMLElement, id: number, key: string): void => {
      root
        .querySelector<HTMLElement>(`[data-move-id="${id}"]`)!
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      page.detectChanges();
    };

    beforeEach(() => {
      saveWatchlistOrder.mockReset().mockReturnValue(of(undefined));
      setFavorite.mockReset().mockImplementation((id: number, isFavorite: boolean) => of({ ...lists[id - 1], isFavorite }));
    });

    it('moves a watchlist with the keyboard and saves the order', () => {
      const root = openDropdown();

      press(root, 1, 'ArrowDown');

      expect(rows(root)).toEqual(['Two', 'One', 'Three']);
      expect(saveWatchlistOrder).toHaveBeenCalledWith('US', ['2', '1', '3'], 1);
    });

    it('puts the order back and says so when saving fails', () => {
      saveWatchlistOrder.mockReturnValue(throwError(() => new Error('offline')));
      const root = openDropdown();

      press(root, 3, 'Home');
      page.detectChanges();

      expect(rows(root)).toEqual(['One', 'Two', 'Three']);
      expect(root.textContent).toContain('The new watchlist order could not be saved.');
    });

    it('keeps every row where it is when a watchlist is starred', () => {
      const root = openDropdown();

      root.querySelector<HTMLButtonElement>('button[aria-label="Add Three to favorites"]')!.click();
      page.detectChanges();

      expect(rows(root)).toEqual(['One', 'Two', '★ Three']);
      expect(saveWatchlistOrder).not.toHaveBeenCalled();
    });
  });

  describe('company description and 52-week columns', () => {
    const rows = [
      { id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false },
      { id: 2, symbol: 'SPY', name: 'SPDR S&P 500 ETF', isFavorite: false },
    ];
    const lists: ApiWatchlist[] = [{ ...watchlists[0], items: rows }];

    beforeEach(() => {
      watchMarketData.mockReturnValue(
        of({
          rows: [
            {
              symbol: 'AAPL',
              price: { value: 150, source: 'Finnhub' },
              week52Low: { value: 100, source: 'Finnhub' },
              week52High: { value: 200, source: 'Finnhub' },
            },
            { symbol: 'SPY', price: { value: 500, source: 'Finnhub' }, etf: { value: true, source: 'FMP' } },
          ],
          refreshing: [],
        }),
      );
    });

    it('shows each research link as the site icon, with its name only as the tooltip', () => {
      const page = render(lists, {}, ['symbol', 'description']);
      const links = [...page.querySelectorAll<HTMLAnchorElement>('.site-icon-link')];

      expect(links.length).toBeGreaterThan(0);
      expect(links.every((link) => link.querySelector('img')?.getAttribute('src')?.startsWith('site-icons/'))).toBe(true);
      expect(links.every((link) => !link.textContent!.trim())).toBe(true);
      expect(links.map((link) => link.title)).toContain('TradingView');
      expect(links[0].getAttribute('aria-label')).toContain('in a new tab');
    });

    it('links Google Finance with the listing exchange from the US symbol directory', () => {
      const root = render(lists, {}, ['symbol', 'description']);
      TestBed.inject(HttpTestingController)
        .expectOne('/api/us/nasdaq/symbols')
        .flush([
          { symbol: 'AAPL', name: 'Apple', type: 'EQUITY', exchange: 'NYSE' },
          { symbol: 'SPY', name: 'S&P 500', type: 'ETF', exchange: 'NYSE Arca' },
        ]);
      page.detectChanges();
      const links = [...root.querySelectorAll<HTMLAnchorElement>('a[title="Google Finance"]')].map((link) => link.getAttribute('href'));

      expect(links).toContain('https://www.google.com/finance/beta/quote/AAPL:NYSE');
      expect(links).toContain('https://www.google.com/finance/beta/quote/SPY:NYSEARCA');
      // The same answer marks the ETF rows.
      expect(root.querySelectorAll('.description-view-button:not(.ai-analysis-button)').length).toBe(1);
    });

    it('leaves out the View button for an ETF and keeps it for a stock', () => {
      const page = render(lists, {}, ['symbol', 'description']);
      const rowOf = (symbol: string) => [...page.querySelectorAll('tbody tr')].find((row) => row.textContent!.includes(symbol))!;

      const view = rowOf('AAPL').querySelector('.description-view-button')!;
      expect(view.textContent!.trim()).toBe('');
      expect(view.querySelector('svg')).not.toBeNull();
      expect(view.getAttribute('aria-label')).toBe('View description for Apple');
      expect((view as HTMLElement).title).toBe('View description');
      expect(rowOf('SPY').querySelector('.description-view-button:not(.ai-analysis-button)')).toBeNull();
      expect(rowOf('SPY').querySelectorAll('.site-icon-link').length).toBeGreaterThan(0);
    });

    it('opens the AI analysis popup for a stock with its ticker, name and market', () => {
      getStockAnalyses.mockReset().mockReturnValue(
        of({
          market: 'US',
          symbol: 'AAPL',
          analyses: [],
          pending: [],
          failures: [],
          providers: [],
        }),
      );
      const root = render(lists, {}, ['symbol', 'description']);
      const rowOf = (symbol: string) => [...root.querySelectorAll('tbody tr')].find((row) => row.textContent!.includes(symbol))!;
      const ai = rowOf('AAPL').querySelector<HTMLButtonElement>('.ai-analysis-button')!;

      expect(ai.getAttribute('aria-label')).toBe('AI analysis of Apple');

      ai.click();
      page.detectChanges();

      const dialog = document.querySelector('[role="dialog"][aria-labelledby="stock-ai-title"]')!;
      expect(dialog.textContent).toContain('AAPL · United States · AI analysis');
      expect(dialog.querySelector('app-stock-analysis')).not.toBeNull();
      const sites = [...dialog.querySelectorAll('.ai-title a')].map((link) => link.getAttribute('aria-label'));
      expect(sites).toContain('Open AAPL on TradingView in a new tab');
      expect(getStockAnalyses).toHaveBeenCalledWith({
        market: 'US',
        symbol: 'AAPL',
        name: 'Apple',
        sector: null,
        industry: null,
        watchlists: 'TOP',
      });

      dialog.querySelector<HTMLButtonElement>('button[aria-label="Close AI analysis"]')!.click();
      page.detectChanges();
      expect(document.querySelector('[aria-labelledby="stock-ai-title"]')).toBeNull();
    });

    it('opens the ETF analysis for an ETF and waits for the Analyse button when none is saved', () => {
      getEtfAnalyses.mockReset().mockReturnValue(
        of({
          market: 'US',
          symbol: 'SPY',
          analyses: [],
          pending: [],
          failures: [],
          providers: [{ provider: 'GEMINI', configured: true }],
        }),
      );
      requestEtfAnalysis.mockReset().mockReturnValue(
        of({
          market: 'US',
          symbol: 'SPY',
          analyses: [],
          pending: [],
          failures: [{ provider: 'GEMINI', message: 'Busy' }],
          providers: [{ provider: 'GEMINI', configured: true }],
        }),
      );
      const root = render(lists, {}, ['symbol', 'description']);
      const spy = [...root.querySelectorAll('tbody tr')].find((row) => row.textContent!.includes('SPY'))!;

      spy.querySelector<HTMLButtonElement>('.ai-analysis-button')!.click();
      page.detectChanges();

      const dialog = root.querySelector('[aria-labelledby="watchlist-etf-ai-title"]')!;
      expect(dialog.textContent).toContain('SPY · United States · ETF AI analysis');
      expect(getEtfAnalyses.mock.calls[0][0]).toMatchObject({ market: 'US', symbol: 'SPY', name: 'SPDR S&P 500 ETF' });
      expect(requestEtfAnalysis).not.toHaveBeenCalled();

      dialog.querySelector<HTMLButtonElement>('button[aria-label="Close AI analysis"]')!.click();
      page.detectChanges();
      expect(root.querySelector('app-etf-analysis')).toBeNull();
    });

    it('lists the ETFs after the stocks, whatever column sorts the table', () => {
      watchMarketData.mockReturnValue(
        of({
          rows: [
            { symbol: 'AAPL', price: { value: 150, source: 'Finnhub' } },
            { symbol: 'SPY', price: { value: 500, source: 'Finnhub' }, etf: { value: true, source: 'FMP' } },
          ],
          refreshing: [],
        }),
      );
      const etfFirst = [{ ...watchlists[0], items: [rows[1], rows[0]] }];
      const root = render(etfFirst, {}, ['symbol', 'price']);
      const symbols = () => [...root.querySelectorAll('tbody tr')].map((row) => row.textContent!.match(/AAPL|SPY/)![0]);

      expect(symbols()).toEqual(['AAPL', 'SPY']);
      for (const header of root.querySelectorAll<HTMLButtonElement>('thead button')) {
        header.click();
        page.detectChanges();
        expect(symbols()).toEqual(['AAPL', 'SPY']);
      }
    });

    it('keeps starred stocks and ETFs at the top, whatever column sorts the table', () => {
      const items = ['AAPL', 'MSFT', 'NVDA', 'QQQ', 'SPY'].map((symbol, index) => ({
        id: index + 1,
        symbol,
        name: symbol,
        isFavorite: symbol === 'NVDA' || symbol === 'SPY',
      }));
      const etf = { value: true, source: 'FMP' };
      watchMarketData.mockReturnValue(of({ rows: ['QQQ', 'SPY'].map((symbol) => ({ symbol, etf })), refreshing: [] }));
      const root = render([{ ...watchlists[0], items }], {}, ['symbol']);
      const symbols = () => [...root.querySelectorAll('tbody tr')].map((row) => row.textContent!.match(/AAPL|MSFT|NVDA|QQQ|SPY/)![0]);
      const sort = () => {
        root.querySelector<HTMLButtonElement>('thead button')!.click();
        page.detectChanges();
      };

      sort();
      expect(symbols()).toEqual(['NVDA', 'SPY', 'AAPL', 'MSFT', 'QQQ']);
      sort();
      expect(symbols()).toEqual(['NVDA', 'SPY', 'MSFT', 'AAPL', 'QQQ']);

      const star = (label: string) => root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      star('Add QQQ to favorites').click();
      page.detectChanges();
      expect(symbols()).toEqual(['NVDA', 'SPY', 'QQQ', 'MSFT', 'AAPL']);
      star('Remove NVDA from favorites').click();
      page.detectChanges();
      expect(symbols()).toEqual(['SPY', 'QQQ', 'NVDA', 'MSFT', 'AAPL']);
    });

    it('draws the 52-week range as one line with a low, a high and a price marker', () => {
      const page = render(lists, {}, ['symbol', 'week52Range']);
      const range = page.querySelector('.week-range')!;

      expect(range.querySelector('.range-end.low')).not.toBeNull();
      expect(range.querySelector('.range-end.high')).not.toBeNull();
      expect(range.querySelector<HTMLElement>('.range-dot')!.style.left).toBe('50%');
      expect(range.querySelector('.range-price')!.textContent).toContain('150.00');
      expect(range.querySelector('.range-values .low')!.textContent).toContain('100.00');
      expect(range.querySelector('.range-values .high')!.textContent).toContain('200.00');
      expect(range.getAttribute('aria-label')).toContain('52-week range');
    });

    it('draws the one range column for a person who saved the 52-week high and low', () => {
      const page = render(lists, {}, ['symbol', 'week52High', 'week52Low']);

      const headers = page.querySelector('thead')!.textContent!;
      expect(headers).toContain('52-week range');
      expect(headers).not.toContain('52-week high');
      expect(page.querySelectorAll('.week-range').length).toBe(1);
    });
  });
});
