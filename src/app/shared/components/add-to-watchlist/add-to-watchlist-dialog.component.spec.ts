import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistAddition, WatchlistAdditionsService } from '../../../core/watchlists/watchlist-additions.service';
import { ApiWatchlist, WatchlistsService } from '../../../core/watchlists/watchlists.service';
import { AddToWatchlistDialogComponent } from './add-to-watchlist-dialog.component';

const held = { id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false };
const list = (id: number, name: string, items = [] as ApiWatchlist['items']): ApiWatchlist => ({
  id,
  name,
  market: 'US',
  currency: 'USD',
  userId: 1,
  isFavorite: false,
  items,
});

describe('AddToWatchlistDialogComponent', () => {
  const getWatchlists = vi.fn();
  const addItems = vi.fn();
  const usSearch = vi.fn();
  let fixture: ComponentFixture<AddToWatchlistDialogComponent>;
  let component: AddToWatchlistDialogComponent;
  let page: HTMLElement;

  function render(lists$ = of([list(1, 'Held', [held]), list(2, 'Ideas'), list(3, 'Dividends')])): void {
    getWatchlists.mockReturnValue(lists$);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: WatchlistsService, useValue: { getWatchlists, addItems } },
        { provide: UsSymbolsService, useValue: { search: usSearch } },
        { provide: NseSymbolsService, useValue: { search: () => of([]) } },
      ],
    });
    fixture = TestBed.createComponent(AddToWatchlistDialogComponent);
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('symbol', 'AAPL');
    component = fixture.componentInstance;
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const boxes = () => [...page.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  const tick = (index: number): void => {
    boxes()[index].click();
    fixture.detectChanges();
  };
  const submit = (): void => {
    component.add(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    getWatchlists.mockReset();
    addItems.mockReset();
    usSearch.mockReset().mockReturnValue(of([{ symbol: 'AAPL', name: 'Apple Inc. - Common Stock' }]));
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 1 }));
  });
  afterEach(() => sessionStorage.removeItem('folio-session'));

  it('opens as a modal, names the stock and shows the lists, with the ones that hold it locked', () => {
    render();
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(page.querySelector('h2')?.textContent).toBe('Add AAPL to a watchlist');
    expect(page.querySelector('.company')?.textContent).toContain('Apple Inc.');
    expect(boxes().map((box) => [box.checked, box.disabled])).toEqual([
      [true, true],
      [false, false],
      [false, false],
    ]);
    expect(page.textContent).toContain('already there');
  });

  it('shows a loading note, and a retry when the lists cannot be loaded', () => {
    render(NEVER as never);
    expect(page.textContent).toContain('Loading your watchlists');
    fixture.destroy();
    TestBed.resetTestingModule();
    render(throwError(() => new Error('down')));
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not be loaded');
    getWatchlists.mockReturnValue(of([list(2, 'Ideas')]));
    [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Try again'))!.click();
    fixture.detectChanges();
    expect(boxes().length).toBe(1);
  });

  it('points to the watchlist page when the person has no list', () => {
    render(of([]));
    expect(page.textContent).toContain('You have no US watchlist yet');
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/watchlists/us');
  });

  it('filters by name and keeps ticks that the filter hides', () => {
    render();
    tick(1);
    const filter = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    filter.value = 'divid';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(boxes().length).toBe(1);
    expect(component.selectedIds()).toEqual([2]);
    filter.value = 'zzz';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(page.textContent).toContain('No watchlist matches');
  });

  it('counts the ticked lists on the Add button', () => {
    render();
    const add = () => [...page.querySelectorAll('button')].find((button) => button.type === 'submit')!;
    expect(add().disabled).toBe(false);
    expect(add().textContent?.trim()).toBe('Add');
    tick(1);
    expect(add().textContent?.trim()).toBe('Add');
    tick(2);
    expect(add().textContent?.trim()).toBe('Add to 2 watchlists');
    tick(2);
    expect(component.selectedIds()).toEqual([2]);
  });

  it('does not tick a list that already holds the stock', () => {
    render();
    component.toggle(component.watchlists()![0]);
    expect(component.selectedIds()).toEqual([]);
  });

  it('saves to every ticked list, announces each save and unticks the saved lists', () => {
    addItems.mockImplementation((_market, id) => of([{ id: 10 + id, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false }]));
    render();
    const announced: WatchlistAddition[] = [];
    TestBed.inject(WatchlistAdditionsService).added$.subscribe((addition) => announced.push(addition));
    tick(1);
    tick(2);
    submit();
    expect(addItems).toHaveBeenCalledTimes(2);
    expect(addItems).toHaveBeenCalledWith('US', 2, [{ symbol: 'AAPL', name: 'Apple Inc.' }], 1);
    expect(announced.map((addition) => addition.watchlistName)).toEqual(['Ideas', 'Dividends']);
    expect(component.notice()).toContain('AAPL added to Ideas, Dividends.');
    expect(component.selectedIds()).toEqual([]);
    expect(component.saving()).toBe(false);
    expect(boxes().map((box) => box.disabled)).toEqual([true, true, true]);
    // Everything was saved, so the popup closes.
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(1);
  });

  it('names the lists that failed and why, and still reports those that worked', () => {
    addItems.mockImplementation((_market, id) =>
      id === 2
        ? of([{ id: 12, symbol: 'AAPL', name: 'Apple Inc.', isFavorite: false }])
        : throwError(() => new HttpErrorResponse({ status: 0 })),
    );
    render();
    tick(1);
    tick(2);
    submit();
    expect(page.querySelector('.text-success')?.textContent).toContain('added to Ideas');
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('was not added to Dividends');
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('folio-portfolio-api');
    expect(component.selectedIds()).toEqual([3]);
  });

  it('says to tick a list, instead of saving, when none is ticked, and clears the message once one is', () => {
    render();
    submit();
    expect(addItems).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Tick at least one watchlist.');
    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
    tick(1);
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('stays open when a save fails, so the person can read why', () => {
    addItems.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();
    tick(1);
    submit();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('was not added to Ideas');
    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
  });

  it('warns when the ticker is not in the symbol list, and says nothing when the list cannot be read', () => {
    usSearch.mockReturnValue(of([]));
    render();
    expect(page.textContent).toContain('is not in the US symbol');
    fixture.destroy();
    TestBed.resetTestingModule();
    usSearch.mockReturnValue(throwError(() => new Error('x')));
    render();
    expect(page.textContent).not.toContain('is not in the US symbol');
    expect(page.querySelector('.company')?.textContent).toContain('AAPL');
  });

  it('closes from the × and Close buttons, and keeps clicks and keys from reaching the page behind', () => {
    const close = vi.fn();
    HTMLDialogElement.prototype.close = close;
    render();
    page.querySelector<HTMLButtonElement>('.dialog-close')!.click();
    expect(close).toHaveBeenCalledTimes(1);
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    const stop = vi.spyOn(event, 'stopPropagation');
    page.querySelector('dialog')!.dispatchEvent(event);
    expect(stop).toHaveBeenCalled();
  });
});
