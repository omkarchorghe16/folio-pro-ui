import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistAddition, WatchlistAdditionsService } from '../../../core/watchlists/watchlist-additions.service';
import { WatchlistsService } from '../../../core/watchlists/watchlists.service';
import { AddToWatchlistComponent } from './add-to-watchlist.component';
import { watchlistSymbol } from './watchlist-symbol';

describe('AddToWatchlistComponent', () => {
  // The user ID of every call is the signed-in account.
  beforeEach(() => sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 1 })));
  afterEach(() => sessionStorage.removeItem('folio-session'));

  const item = { id: 1, symbol: 'INFY', name: 'Infosys', isFavorite: false };
  const list = (id: number, name: string, items: (typeof item)[]) => ({
    id,
    name,
    market: 'India',
    currency: 'INR',
    userId: 1,
    isFavorite: false,
    items,
  });
  const addItems = vi.fn().mockReturnValue(of([item]));

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  function render(symbol: string | null) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: WatchlistsService,
          useValue: {
            getWatchlists: () => of([list(1, 'Held', [item]), list(2, 'Ideas', [])]),
            addItems,
          },
        },
        { provide: NseSymbolsService, useValue: { search: () => of([{ symbol: 'INFY', name: 'Infosys Limited' }]) } },
        { provide: UsSymbolsService, useValue: { search: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(AddToWatchlistComponent);
    fixture.componentRef.setInput('market', 'India');
    fixture.componentRef.setInput('symbol', symbol);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  /** The popup is a deferred block, so it appears after the click settles. */
  async function open(symbol = 'NSE:INFY.NS') {
    const view = render(symbol);
    view.page.querySelector<HTMLButtonElement>('button')!.click();
    view.fixture.detectChanges();
    await view.fixture.whenStable();
    view.fixture.detectChanges();
    return view;
  }

  const boxes = (page: HTMLElement) => [...page.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];

  it('shows lists that hold the stock ticked and locked, and saves to the one ticked', async () => {
    const added: WatchlistAddition[] = [];
    const { fixture, page } = await open();
    TestBed.inject(WatchlistAdditionsService).added$.subscribe((addition) => added.push(addition));

    expect(boxes(page).map((box) => [box.disabled, box.checked])).toEqual([
      [true, true],
      [false, false],
    ]);
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);

    boxes(page)[1].click();
    fixture.detectChanges();
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(addItems).toHaveBeenCalledWith('India', 2, [{ symbol: 'INFY', name: expect.stringContaining('Infosys') }], 1);
    expect(added.map((addition) => addition.watchlistId)).toEqual([2]);
  });

  it('filters the lists as the person types and keeps ticks that the filter hides', async () => {
    addItems.mockClear();
    const { fixture, page } = await open();
    const filterBox = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (text: string) => {
      filterBox.value = text;
      filterBox.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    type('ide');
    expect(page.querySelectorAll('fieldset label').length).toBe(1);
    boxes(page)[0].click();
    type('hel');
    expect(page.querySelectorAll('fieldset label').length).toBe(1);
    type('zzz');
    expect(page.textContent).toContain('No watchlist matches');
    type('');
    expect(boxes(page).map((box) => box.checked)).toEqual([true, true]);
    expect(page.querySelector('button[type="submit"]')!.textContent).toContain('Add');
  });

  it('saves to several lists at once and says which ones failed', async () => {
    const three = [list(1, 'Held', [item]), list(2, 'Ideas', []), list(3, 'Income', []), list(4, 'Growth', [])];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: WatchlistsService,
          useValue: {
            getWatchlists: () => of(three),
            addItems: (_market: string, id: number) => (id === 4 ? throwError(() => new Error('nope')) : of([item])),
          },
        },
        { provide: NseSymbolsService, useValue: { search: () => of([]) } },
        { provide: UsSymbolsService, useValue: { search: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(AddToWatchlistComponent);
    fixture.componentRef.setInput('market', 'India');
    fixture.componentRef.setInput('symbol', 'INFY');
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    [1, 2, 3].forEach((index) => boxes(page)[index].click());
    fixture.detectChanges();
    expect(page.querySelector('button[type="submit"]')!.textContent).toContain('Add to 3 watchlists');

    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(page.textContent).toContain('INFY added to Ideas, Income.');
    expect(page.textContent).toContain('INFY was not added to Growth.');
    expect(boxes(page).map((box) => box.checked)).toEqual([true, true, true, true]);
    expect(boxes(page)[3].disabled).toBe(false);
  });

  it('shows no button for text that is not a ticker', () => {
    expect(render('Not listed yet').page.querySelector('button')).toBeNull();
    expect(watchlistSymbol('US', ' brk.b ')).toBe('BRK.B');
    expect(watchlistSymbol('US', null)).toBeNull();
  });
});
