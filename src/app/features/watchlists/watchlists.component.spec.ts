import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WatchlistColumnPreferencesService } from '../../core/services/watchlist-column-preferences.service';
import { ApiWatchlist, WatchlistsService } from '../../core/services/watchlists.service';
import { FAVORITE_SYMBOLS_STORAGE_KEY } from './stored-favorites';
import { WatchlistsComponent } from './watchlists.component';

const watchlists: ApiWatchlist[] = [{
  id: 1, name: 'TOP', market: 'US', currency: 'USD', userId: 1, isFavorite: false,
  items: [
    { id: 1, symbol: 'AAPL', name: 'Apple', isFavorite: false },
    { id: 2, symbol: 'MSFT', name: 'Microsoft', isFavorite: true },
  ],
}];

describe('WatchlistsComponent favorite stocks', () => {
  const setStockFavorite = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    setStockFavorite.mockReset().mockReturnValue(of(undefined));
  });

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [WatchlistsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { market: 'US' } }, data: of({ market: 'US' }) } },
        { provide: WatchlistsService, useValue: { getWatchlists: () => of(watchlists), setStockFavorite } },
        { provide: WatchlistColumnPreferencesService, useValue: { getPreferences: () => of({ columns: [] }) } },
      ],
    });
    const fixture = TestBed.createComponent(WatchlistsComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const star = (page: HTMLElement, label: string): HTMLButtonElement =>
    page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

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
});
