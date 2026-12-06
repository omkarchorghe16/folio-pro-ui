import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EtfCatalog } from '../../core/models/etf.models';
import { EtfCatalogService } from '../../core/services/etf-catalog.service';
import { EtfComponent } from './etf.component';

function catalog(): EtfCatalog {
  return {
    market: 'US',
    categories: [
      { id: 1, kind: 'TYPE', name: 'Large cap', sortOrder: 1, etfIds: [10, 11] },
      { id: 2, kind: 'TYPE', name: 'Growth', sortOrder: 2, etfIds: [11] },
      { id: 3, kind: 'SECTOR', name: 'Technology', sortOrder: 1, etfIds: [12] },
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
  let fixture: ComponentFixture<EtfComponent>;
  let page: HTMLElement;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [EtfComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: EtfCatalogService, useValue: {
          getCatalog, saveGroupOrder, saveEtfOrder, setFavorite, exportCsv, importCsv,
          addGroup: vi.fn(), addEtf: vi.fn(), exportFileName: () => 'us-etfs.csv' } }],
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
  const heads = () => [...page.querySelectorAll('.etf-group-head .sector-name')].map((n) => n.textContent!.replace(/[▾▸]/, '').trim());
  const symbols = () => [...page.querySelectorAll('.industry-list .sector-pick .sector-name')].map((n) => n.textContent!.trim());

  beforeEach(() => {
    getCatalog.mockReset().mockImplementation(() => of(catalog()));
    saveGroupOrder.mockReset().mockReturnValue(of(undefined));
    saveEtfOrder.mockReset().mockReturnValue(of(undefined));
    setFavorite.mockReset().mockReturnValue(of(undefined));
    exportCsv.mockReset();
    importCsv.mockReset();
  });

  it('lists the types and then the sectors of the market, with favorites on top', () => {
    render();

    expect(getCatalog).toHaveBeenCalledWith('US');
    expect(heads()).toEqual(['Large cap', 'Growth', 'Technology']);
    expect(text()).toContain('ETF types');
    expect(text()).toContain('Sectors');
    expect(text()).toContain('Favorites');
    expect(page.querySelector('.list-heading')!.textContent).toContain('Favorites');
  });

  it('opens and closes the menu of a group to show its ETFs', () => {
    render();
    expect(symbols()).toEqual([]);

    click('.etf-group-head .sector-pick', 'Large cap');
    expect(symbols()).toEqual(['SPY', 'QQQ']);
    expect(page.querySelector('.etf-group-head .sector-pick')!.getAttribute('aria-expanded')).toBe('true');

    click('.etf-group-head .sector-pick', 'Large cap');
    expect(symbols()).toEqual([]);
  });

  it('filters by ETF name and opens the groups it finds, and does not let rows move meanwhile', () => {
    render();
    const filter = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    filter.value = 'invesco';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(heads()).toEqual(['Large cap', 'Growth']);
    expect(symbols()).toEqual(['QQQ', 'QQQ']);
    expect(text()).toContain('Clear the filter to rearrange.');
    expect(page.querySelector<HTMLButtonElement>('[data-move-group="1"]')!.disabled).toBe(true);
  });

  it('shows the picked ETF with the groups it is in', () => {
    render();
    click('.etf-group-head .sector-pick', 'Growth');
    click('.industry-list .sector-pick', 'QQQ');

    const card = page.querySelector('.etf-card')!.textContent!.replace(/\s+/g, ' ');
    expect(card).toContain('Invesco QQQ');
    expect(card).toContain('Large cap');
    expect(card).toContain('Growth');
    expect(card).not.toContain('Technology');
  });

  it('stars an ETF at once and puts the star back with the reason when saving fails', () => {
    render();
    click('.etf-group-head .sector-pick', 'Large cap');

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

  it('moves a type with the keyboard, within its kind, and saves the order', () => {
    render();

    key('[data-move-group="1"]', 'ArrowDown');

    expect(heads()).toEqual(['Growth', 'Large cap', 'Technology']);
    expect(saveGroupOrder).toHaveBeenCalledWith('US', 'TYPE', [2, 1]);
    expect(text()).toContain('Large cap moved to position 2 of 2.');

    key('[data-move-group="3"]', 'ArrowUp');
    expect(saveGroupOrder).toHaveBeenCalledTimes(1);
  });

  it('moves an ETF within its group with the keyboard and saves the order of the group', () => {
    render();
    click('.etf-group-head .sector-pick', 'Large cap');

    key('[data-move-etf="1-10"]', 'End');

    expect(symbols()).toEqual(['QQQ', 'SPY']);
    expect(saveEtfOrder).toHaveBeenCalledWith('US', 1, [11, 10]);
  });

  it('loads the saved order again and says so when an order cannot be saved', () => {
    saveGroupOrder.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();

    key('[data-move-group="1"]', 'ArrowDown');

    expect(text()).toContain('The order of the types could not be saved.');
    expect(getCatalog).toHaveBeenCalledTimes(2);
    expect(heads()).toEqual(['Large cap', 'Growth', 'Technology']);
  });

  it('loads the other market when it is picked', () => {
    render();

    click('[role="group"] .research-button', 'India');

    expect(getCatalog).toHaveBeenLastCalledWith('India');
  });

  it('says so, with a retry, when the ETFs cannot be loaded', () => {
    getCatalog.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();

    expect(text()).toContain('The ETFs could not be loaded. The portfolio service (port 8081) is not reachable.');
    click('.research-error .research-button', 'Try again');
    expect(heads()).toEqual(['Large cap', 'Growth', 'Technology']);
  });

  it('tells what an import added and reloads the catalog', () => {
    importCsv.mockReturnValue(of({ market: 'US', categoriesAdded: 1, etfsAdded: 2, membershipsAdded: 3, rowsSkipped: 1 }));
    render();
    const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [new File(['kind,group,symbol'], 'etfs.csv')] });

    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(importCsv).toHaveBeenCalled();
    expect(text()).toContain('Imported: 1 new types or sectors, 2 new ETFs, 3 ETFs placed in groups. 1 row was skipped.');
    expect(getCatalog).toHaveBeenCalledTimes(2);
  });

  it('opens the dialog to add an ETF to the group whose plus was pressed', () => {
    render();

    page.querySelector<HTMLButtonElement>('[aria-label="Add an ETF to Growth"]')!.click();
    fixture.detectChanges();

    expect(page.querySelector('app-etf-dialog')).not.toBeNull();
    expect(page.querySelector('#etf-dialog-title')!.textContent).toContain('Add an ETF to the US');
    const ticked = [...page.querySelectorAll<HTMLInputElement>('.etf-group-option input')].map((box) => box.checked);
    expect(ticked).toEqual([false, true, false]);
  });
});
