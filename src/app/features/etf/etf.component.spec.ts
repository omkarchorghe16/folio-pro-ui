import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EtfCatalog } from '../../core/etf/etf.models';
import { EtfAnalysisService } from '../../core/etf/etf-analysis.service';
import { EtfTypeAnalysisService } from '../../core/etf/etf-type-analysis.service';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { signInAs } from '../../core/auth/sign-in-as.testing';
import { EtfComponent } from './etf.component';

function catalog(): EtfCatalog {
  return {
    market: 'US',
    categories: [
      { id: 1, kind: 'TYPE', name: 'S&P 500', sortOrder: 1, etfIds: [10, 11], favorite: false },
      { id: 2, kind: 'TYPE', name: 'Large Cap Growth', sortOrder: 2, etfIds: [11], favorite: true },
      { id: 3, kind: 'TYPE', name: 'Technology', sortOrder: 3, etfIds: [12], favorite: false },
    ],
    etfs: [
      { id: 10, symbol: 'SPY', name: 'SPDR S&P 500', favorite: false },
      { id: 11, symbol: 'QQQ', name: 'Invesco QQQ', favorite: true },
      { id: 12, symbol: 'XLK', name: 'Technology Select', notes: 'Big tech', favorite: false },
    ],
  };
}

describe('EtfComponent', () => {
  const getCatalog = vi.fn();
  const saveGroupOrder = vi.fn();
  const saveEtfOrder = vi.fn();
  const setFavorite = vi.fn();
  const exportCsv = vi.fn();
  const importCsv = vi.fn();
  const getAnalyses = vi.fn();
  const getEtfAnalyses = vi.fn();
  const setGroupFavorite = vi.fn();
  let fixture: ComponentFixture<EtfComponent>;
  let page: HTMLElement;

  function render(role: 'ADMIN' | 'USER' = 'ADMIN', market?: 'US' | 'INDIA'): HTMLElement {
    signInAs(role);
    TestBed.configureTestingModule({
      imports: [EtfComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ...(market ? [{ provide: ActivatedRoute, useValue: { snapshot: { data: { market } } } }] : []),
        {
          provide: EtfCatalogService,
          useValue: {
            getCatalog,
            saveGroupOrder,
            saveEtfOrder,
            setFavorite,
            setGroupFavorite,
            exportCsv,
            importCsv,
            addGroup: vi.fn(),
            addEtf: vi.fn(),
            exportFileName: () => 'us-etfs.csv',
          },
        },
        { provide: EtfTypeAnalysisService, useValue: { getAnalyses, requestAnalysis: vi.fn(), watchPending: vi.fn() } },
        { provide: EtfAnalysisService, useValue: { getAnalyses: getEtfAnalyses, requestAnalysis: vi.fn(), watchPending: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(EtfComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
    return page;
  }

  const text = () => page.textContent!.replace(/\s+/g, ' ');
  const click = (selector: string, label: string): void => {
    [...page.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };
  const key = (selector: string, name: string): void => {
    page.querySelector(selector)!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const choose = (label: string): void => click('app-choice-toggle button', label);
  /** The menu opens on the favorites; most tests work in the list of all types. */
  const renderAll = (): void => {
    render();
    choose('All');
  };
  const arrange = (): void => click('nav button', 'Arrange');
  const headings = () => [...page.querySelectorAll('.list-heading')].map((heading) => heading.textContent!.trim());
  const heads = () => [...page.querySelectorAll('.etf-group-head .sector-name')].map((n) => n.textContent!.replace(/[▾▸]/, '').trim());
  const symbols = () =>
    [...page.querySelectorAll('.industry-list:not(.favorite-list) .sector-pick .sector-name')].map((n) => n.textContent!.trim());

  afterEach(() => sessionStorage.clear());

  beforeEach(() => {
    localStorage.clear();
    getCatalog.mockReset().mockImplementation(() => of(catalog()));
    saveGroupOrder.mockReset().mockReturnValue(of(undefined));
    saveEtfOrder.mockReset().mockReturnValue(of(undefined));
    setFavorite.mockReset().mockReturnValue(of(undefined));
    setGroupFavorite.mockReset().mockReturnValue(of(undefined));
    exportCsv.mockReset();
    importCsv.mockReset();
    getEtfAnalyses.mockReset().mockReturnValue(
      of({
        market: 'US',
        symbol: 'QQQ',
        analyses: [],
        pending: [],
        failures: [],
        providers: [],
      }),
    );
    getAnalyses.mockReset().mockReturnValue(
      of({
        market: 'US',
        name: 'x',
        analyses: [],
        pending: [],
        failures: [],
        providers: [],
      }),
    );
  });

  it('opens on the favorites, lists every type under All, and has only the buttons for types and CSV', () => {
    render();

    expect(getCatalog).toHaveBeenCalledWith('US');
    expect(headings()).toEqual(['▾ Favorite ETFs (1)', '▾ Favorite ETF types (1)']);
    expect(heads()).toEqual([]);
    choose('All');
    expect(headings()).toEqual(['▾ ETF types (3)']);
    expect(heads()).toEqual(['S&P 500', 'Large Cap Growth', 'Technology']);
    const buttons = [...page.querySelectorAll<HTMLElement>('.etf-actions button')];
    expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent!.trim())).toEqual([
      'Add ETF type',
      'Import CSV',
      'Export CSV',
    ]);
    expect(buttons.slice(1).every((button) => button.querySelector('svg') && !button.textContent!.trim())).toBe(true);
    expect(buttons[1].title).toBe('Import CSV');
    expect(page.querySelector('.add-in-group')).toBeNull();
  });

  it('opens and closes the menu of a group to show its ETFs', () => {
    renderAll();
    expect(symbols()).toEqual([]);

    click('.etf-group-head .sector-pick', 'S&P 500');
    expect(symbols()).toEqual(['SPY', 'QQQ']);
    expect(page.querySelector('.etf-group-head .sector-pick')!.getAttribute('aria-expanded')).toBe('true');

    click('.etf-group-head .sector-pick', 'S&P 500');
    expect(symbols()).toEqual([]);
  });

  it('searches every ETF from the favorites, opens the types it finds, and does not let rows move meanwhile', () => {
    render();
    const filter = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    filter.value = 'spdr';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(heads()).toEqual(['S&P 500']);
    expect(symbols()).toEqual(['SPY']);
    arrange();
    expect(text()).toContain('Clear the filter to rearrange.');
    expect(page.querySelector<HTMLButtonElement>('[data-move-group="1"]')!.disabled).toBe(true);

    choose('Favorites');
    expect(filter.value).toBe('');
    expect(page.querySelector('.favorite-etfs')).not.toBeNull();
  });

  it('closes the open type when another is opened, and shows ten ETFs until Show all', () => {
    const long = catalog();
    long.etfs = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, symbol: `E${index + 1}`, name: null, favorite: false }));
    long.categories = [
      { id: 1, kind: 'TYPE', name: 'Long', sortOrder: 1, etfIds: long.etfs.map(({ id }) => id), favorite: false },
      { id: 2, kind: 'TYPE', name: 'Short', sortOrder: 2, etfIds: [1], favorite: false },
    ];
    getCatalog.mockReturnValue(of(long));
    render();
    click('.type-pick', 'Long');
    expect(symbols().length).toBe(10);
    click('nav button', 'Show all 12');
    expect(symbols().length).toBe(12);

    click('.type-pick', 'Short');
    expect(symbols()).toEqual(['E1']);
  });

  it('shows the AI analysis of the picked ETF, with the types it is in, without calling a provider', () => {
    render();
    click('.type-pick', 'Large Cap Growth');
    click('.favorite-list .sector-pick', 'QQQ');

    expect(getEtfAnalyses).toHaveBeenCalledWith({
      market: 'US',
      symbol: 'QQQ',
      name: 'Invesco QQQ',
      types: ['S&P 500', 'Large Cap Growth'],
    });
    const analysis = page.querySelector('app-etf-analysis')!.textContent!.replace(/\s+/g, ' ');
    expect(analysis).toContain('Invesco QQQ');
    expect(analysis).toContain('in S&P 500, Large Cap Growth');
    expect(analysis).not.toContain('Technology');
    expect(page.querySelector('.etf-card')).toBeNull();
  });

  it("shows the user's notes under the analysis of an ETF that has some", () => {
    renderAll();
    click('.etf-group-head .sector-pick', 'Technology');
    click('.industry-list:not(.favorite-list) .sector-pick', 'XLK');

    expect(page.querySelector('.etf-card')!.textContent).toContain('Big tech');
  });

  it('shows the AI analysis of a type when it is clicked, and of the ETF when an ETF is', () => {
    renderAll();

    click('.etf-group-head .sector-pick', 'S&P 500');

    expect(getAnalyses).toHaveBeenCalledWith('US', 'S&P 500');
    expect(page.querySelector('app-etf-type-analysis')).not.toBeNull();
    expect(page.querySelector('app-etf-analysis')).toBeNull();

    click('.industry-list:not(.favorite-list) .sector-pick', 'QQQ');

    expect(page.querySelector('app-etf-type-analysis')).toBeNull();
    expect(page.querySelector('app-etf-analysis')).not.toBeNull();
  });

  it('shows the picked ETF each time, also when none of them has an analysis', async () => {
    getEtfAnalyses.mockReturnValue(of({ analyses: [], pending: [], failures: [] }));
    renderAll();
    click('.etf-group-head .sector-pick', 'S&P 500');
    const http = TestBed.inject(HttpTestingController);
    http.match('/api/market/us/saved-prices'); // Those of the default view.
    const saved = [
      { symbol: 'SPY', price: 600, changePercentage: 1.5, priceDate: '2026-12-31' },
      { symbol: 'QQQ', price: 500, changePercentage: -0.5, priceDate: '2026-12-31' },
    ];
    const panel = () => page.querySelector('app-etf-analysis')!.textContent!.replace(/\s+/g, ' ');

    click('.industry-list:not(.favorite-list) .sector-pick', 'SPY');
    http.expectOne('/api/market/us/saved-prices').flush(saved);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(panel()).toContain('No analysis yet for SPY');
    expect(panel()).toContain('SPY: last saved price$600.00 · +1.50%');

    click('.industry-list:not(.favorite-list) .sector-pick', 'QQQ');
    http.expectOne('/api/market/us/saved-prices').flush(saved);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(panel()).toContain('No analysis yet for QQQ');
    expect(panel()).toContain('QQQ: last saved price$500.00 · -0.50%');
    expect(panel()).toContain('Other ETFs in S&P 500SPY');

    click('app-etf-quick-look button', 'SPY');
    expect(panel()).toContain('No analysis yet for SPY');
  });

  it('shows the favorite types under Favorites and, with the star filled, under All', () => {
    render();
    expect(page.querySelector('[data-type-star="f-2"]')!.getAttribute('aria-pressed')).toBe('true');

    choose('All');
    expect(page.querySelector('[data-type-star="2"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('[data-type-star="1"]')!.getAttribute('aria-pressed')).toBe('false');
  });

  it('saves a type star at once for the current user, and shows the type under favorites', () => {
    renderAll();

    page.querySelector<HTMLElement>('[data-type-star="3"]')!.click();
    fixture.detectChanges();
    expect(setGroupFavorite).toHaveBeenCalledWith('US', 3, true);
    expect(heads().length).toBe(3); // the star does not switch or shorten the list

    choose('Favorites');
    expect(page.querySelector('[data-type-star="f-3"]')).not.toBeNull();
    page.querySelector<HTMLElement>('[data-type-star="f-2"]')!.click();
    fixture.detectChanges();
    expect(setGroupFavorite).toHaveBeenCalledWith('US', 2, false);
    expect(page.querySelector('[data-type-star="f-2"]')).toBeNull();
  });

  it('puts a type star back and says so when saving fails', () => {
    setGroupFavorite.mockReturnValue(throwError(() => new Error('offline')));
    renderAll();

    (page.querySelector('[data-type-star="1"]') as HTMLElement).click();
    fixture.detectChanges();

    expect(page.querySelector('[data-type-star="1"]')!.getAttribute('aria-pressed')).toBe('false');
    expect(text()).toContain('The favorite type S&P 500 could not be saved.');
  });

  it('opens a favorite type in the list on top to show all its ETFs and its analysis, leaving the main list closed', () => {
    render();
    expect(page.querySelector('[data-type-star="f-2"] + .sector-pick')!.getAttribute('aria-expanded')).toBe('false');

    click('[data-type-star="f-2"] + .sector-pick', 'Large Cap Growth');

    expect(getAnalyses).toHaveBeenCalledWith('US', 'Large Cap Growth');
    expect(page.querySelector('[data-type-star="f-2"] + .sector-pick')!.getAttribute('aria-expanded')).toBe('true');
    expect([...page.querySelectorAll('.favorite-list .sector-name')].map((n) => n.textContent!.trim())).toEqual(['QQQ']);
    expect(symbols()).toEqual([]);

    click('[data-type-star="f-2"] + .sector-pick', 'Large Cap Growth');
    expect(page.querySelector('.favorite-list')).toBeNull();
  });

  it('lists the starred ETFs on top, opens one from there, and takes it away with its star', () => {
    render();
    const starred = () => [...page.querySelectorAll('.favorite-etfs .sector-name')].map((name) => name.textContent!.trim());
    expect(starred()).toEqual(['QQQ']);

    click('.favorite-etfs .sector-pick', 'QQQ');
    expect(page.querySelector('app-etf-analysis')!.textContent).toContain('Invesco QQQ');
    expect(page.querySelector('.favorite-etfs .sector-pick')!.getAttribute('aria-current')).toBe('true');

    choose('All');
    click('.etf-group-head .sector-pick', 'S&P 500');
    page.querySelector<HTMLButtonElement>('[data-star="1-10"]')!.click();
    fixture.detectChanges();
    choose('Favorites');
    expect(starred()).toEqual(['QQQ', 'SPY']);
    for (const id of [10, 11]) {
      page.querySelector<HTMLButtonElement>(`[data-star="top-${id}"]`)!.click();
      fixture.detectChanges();
    }
    expect(headings()).toEqual(['▾ Favorite ETF types (1)']);
  });

  it('keeps a starred ETF under its own type too', () => {
    renderAll();
    click('.etf-group-head .sector-pick', 'S&P 500');

    expect(symbols()).toEqual(['SPY', 'QQQ']);
    expect(page.querySelector('[data-star="1-11"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('stars an ETF at once and puts the star back with the reason when saving fails', () => {
    renderAll();
    click('.etf-group-head .sector-pick', 'S&P 500');

    page.querySelector<HTMLButtonElement>('[data-star="1-10"]')!.click();
    fixture.detectChanges();
    expect(setFavorite).toHaveBeenCalledWith('US', 10, true);
    expect(page.querySelector('[data-star="1-10"]')!.getAttribute('aria-pressed')).toBe('true');

    setFavorite.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    page.querySelector<HTMLButtonElement>('[data-star="1-11"]')!.click();
    fixture.detectChanges();

    expect(page.querySelector('[data-star="1-11"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(text()).toContain('The favorite QQQ Invesco QQQ could not be saved.');
    expect(page.querySelector('[data-star="1-11"]')).not.toBeNull();
  });

  it('moves a type with the keyboard and saves the order', () => {
    renderAll();
    arrange();

    key('[data-move-group="1"]', 'ArrowDown');

    expect(heads()).toEqual(['Large Cap Growth', 'S&P 500', 'Technology']);
    expect(saveGroupOrder).toHaveBeenCalledWith('US', 'TYPE', [2, 1, 3]);
    expect(text()).toContain('S&P 500 moved to position 2 of 3.');

    key('[data-move-group="2"]', 'ArrowUp');
    expect(saveGroupOrder).toHaveBeenCalledTimes(1);
  });

  it('moves an ETF within its group with the keyboard and saves the order of the group', () => {
    renderAll();
    arrange();
    click('.etf-group-head .sector-pick', 'S&P 500');

    key('[data-move-etf="1-10"]', 'End');

    expect(symbols()).toEqual(['QQQ', 'SPY']);
    expect(saveEtfOrder).toHaveBeenCalledWith('US', 1, [11, 10]);
  });

  it('loads the saved order again and says so when an order cannot be saved', () => {
    saveGroupOrder.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    renderAll();
    arrange();

    key('[data-move-group="1"]', 'ArrowDown');

    expect(text()).toContain('The order of the ETF types could not be saved.');
    expect(getCatalog).toHaveBeenCalledTimes(2);
    expect(heads()).toEqual(['S&P 500', 'Large Cap Growth', 'Technology']);
  });

  it('shows the market of the address, with no switch on the page', () => {
    render('ADMIN', 'INDIA');

    expect(getCatalog).toHaveBeenLastCalledWith('India');
    expect(page.querySelector('h1')!.textContent).toContain('India');
    expect(page.querySelector('[aria-label="Market"]')).toBeNull();
    expect(sessionStorage.getItem('folio-market:etfs')).toBe('INDIA');
  });

  it('says so, with a retry, when the ETFs cannot be loaded', () => {
    getCatalog.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();

    expect(text()).toContain('The ETFs could not be loaded. The portfolio service (port 8081) is not reachable.');
    click('.research-error .research-button', 'Try again');
    choose('All');
    expect(heads()).toEqual(['S&P 500', 'Large Cap Growth', 'Technology']);
  });

  it('tells what an import added and reloads the catalog', () => {
    importCsv.mockReturnValue(of({ market: 'US', categoriesAdded: 1, etfsAdded: 2, membershipsAdded: 3, rowsSkipped: 1 }));
    render();
    const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [new File(['kind,group,symbol'], 'etfs.csv')] });

    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(importCsv).toHaveBeenCalled();
    expect(text()).toContain('Imported: 1 new ETF types, 2 new ETFs, 3 ETFs placed in types. 1 entry was skipped.');
    expect(getCatalog).toHaveBeenCalledTimes(2);
  });

  it('opens the dialog to add an ETF type and reloads the list after it is added', () => {
    render();

    click('.etf-actions button', 'Add ETF type');

    expect(page.querySelector('app-dialog h2')!.textContent).toContain('Add a US ETF type');
    fixture.debugElement.query((element) => element.name === 'app-etf-dialog').componentInstance.added.emit();
    fixture.detectChanges();

    expect(page.querySelector('app-etf-dialog')).toBeNull();
    expect(getCatalog).toHaveBeenCalledTimes(2);
  });

  it('opens on the default view, whose cards open an ETF or a type, and comes back to it with Home', () => {
    render();
    const isHome = () => page.querySelector('app-menu-home button')!.getAttribute('aria-current');
    expect(page.querySelector('.favorite-chip')).toBeNull();
    expect(isHome()).toBe('true');

    click('app-etf-landing button', 'QQQ');
    expect(page.querySelector('app-etf-analysis')!.textContent).toContain('Invesco QQQ');
    expect(isHome()).toBeNull();

    click('app-menu-home button', 'Home');
    click('app-etf-landing button', 'Large Cap Growth');
    expect(getAnalyses).toHaveBeenCalledWith('US', 'Large Cap Growth');
    expect(page.querySelector('app-etf-type-analysis app-no-analysis')!.textContent).toContain('QQQ');

    click('app-no-analysis button', 'QQQ');
    expect(page.querySelector('app-etf-analysis')).not.toBeNull();
  });

  it('gives a normal user the export button only: no import, no Add ETF type', () => {
    getCatalog.mockReturnValue(of(catalog()));
    render('USER');
    const labels = [...page.querySelectorAll('.etf-actions button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent!.trim(),
    );
    expect(labels).toEqual(['Export CSV']);
    expect(page.querySelector('input[type="file"]')).toBeNull();
    expect(page.querySelector('.etf-actions')!.getAttribute('aria-label')).toBe('Export');
    // Everything else stays: favorites and the drag handles.
    expect(page.querySelector('.favorite-star')).not.toBeNull();
    choose('All');
    arrange();
    expect(page.querySelector('.drag-handle')).not.toBeNull();
  });

  it('gives an admin the import, export and Add ETF type buttons', () => {
    getCatalog.mockReturnValue(of(catalog()));
    render('ADMIN');
    const labels = [...page.querySelectorAll('.etf-actions button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent!.trim(),
    );
    expect(labels).toEqual(['Add ETF type', 'Import CSV', 'Export CSV']);
  });
});
