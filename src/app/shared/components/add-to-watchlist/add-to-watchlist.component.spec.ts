import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistAddition, WatchlistAdditionsService } from '../../../core/watchlists/watchlist-additions.service';
import { WatchlistsService } from '../../../core/watchlists/watchlists.service';
import { AddToWatchlistComponent } from './add-to-watchlist.component';
import { watchlistSymbol } from './watchlist-symbol';

describe('AddToWatchlistComponent', () => {
  const item = { id: 1, symbol: 'INFY', name: 'Infosys', isFavorite: false };
  const list = (id: number, name: string, items: typeof item[]) =>
    ({ id, name, market: 'India', currency: 'INR', userId: 1, isFavorite: false, items });
  const addItems = vi.fn().mockReturnValue(of([item]));

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  });

  function render(symbol: string | null) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: WatchlistsService, useValue: {
          getWatchlists: () => of([list(1, 'Held', [item]), list(2, 'Ideas', [])]), addItems,
        } },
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

  it('saves the stock to the picked list, leaving out lists that hold it', () => {
    const added: WatchlistAddition[] = [];
    const { fixture, page } = render('NSE:INFY.NS');
    TestBed.inject(WatchlistAdditionsService).added$.subscribe((addition) => added.push(addition));

    page.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    const radios = page.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect([...radios].map((radio) => [radio.disabled, radio.checked])).toEqual([[true, false], [false, true]]);

    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(addItems).toHaveBeenCalledWith('India', 2, [{ symbol: 'INFY', name: expect.stringContaining('Infosys') }], 1);
    expect(page.textContent).toContain('INFY added to Ideas.');
    expect(added.map((addition) => addition.watchlistId)).toEqual([2]);
  });

  it('shows no button for text that is not a ticker', () => {
    expect(render('Not listed yet').page.querySelector('button')).toBeNull();
    expect(watchlistSymbol('US', ' brk.b ')).toBe('BRK.B');
    expect(watchlistSymbol('US', null)).toBeNull();
  });
});
