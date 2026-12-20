import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CryptoCatalog } from '../../core/crypto/crypto.models';
import { CryptoAnalysisService } from '../../core/crypto/crypto-analysis.service';
import { CryptoCatalogService } from '../../core/crypto/crypto-catalog.service';
import { CryptoComponent } from './crypto.component';

function catalog(): CryptoCatalog {
  return {
    categories: [
      { id: 1, name: 'Layer 1', sortOrder: 1, coinIds: [10, 11], favorite: false },
      { id: 2, name: 'DeFi', sortOrder: 2, coinIds: [12], favorite: true },
    ],
    coins: [
      { id: 10, symbol: 'BTC', name: 'Bitcoin', favorite: false },
      { id: 11, symbol: 'ETH', name: 'Ethereum', favorite: true },
      { id: 12, symbol: 'UNI', name: 'Uniswap', favorite: false },
    ],
  };
}

describe('CryptoComponent', () => {
  const getCatalog = vi.fn();
  const saveGroupOrder = vi.fn();
  const saveCoinOrder = vi.fn();
  const setCoinFavorite = vi.fn();
  const setGroupFavorite = vi.fn();
  const getAnalyses = vi.fn();
  let fixture: ComponentFixture<CryptoComponent>;
  let page: HTMLElement;

  function render(): void {
    TestBed.configureTestingModule({
      imports: [CryptoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: CryptoCatalogService,
          useValue: {
            getCatalog,
            saveGroupOrder,
            saveCoinOrder,
            setCoinFavorite,
            setGroupFavorite,
            addGroup: vi.fn(),
            addCoin: vi.fn(),
          },
        },
        { provide: CryptoAnalysisService, useValue: { getAnalyses, requestAnalysis: vi.fn(), watchPending: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(CryptoComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  }

  const text = () => page.textContent!.replace(/\s+/g, ' ');
  const click = (selector: string, label: string): void => {
    [...page.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };
  const heads = () => [...page.querySelectorAll('.etf-group-head .sector-name')].map((n) => n.textContent!.replace(/[▾▸]/, '').trim());
  const symbols = () =>
    [...page.querySelectorAll('.industry-list:not(.favorite-list) .sector-pick .sector-name')].map((n) => n.textContent!.trim());

  beforeEach(() => {
    getCatalog.mockReset().mockImplementation(() => of(catalog()));
    saveGroupOrder.mockReset().mockReturnValue(of(undefined));
    saveCoinOrder.mockReset().mockReturnValue(of(undefined));
    setCoinFavorite.mockReset().mockReturnValue(of(undefined));
    setGroupFavorite.mockReset().mockReturnValue(of(undefined));
    getAnalyses.mockReset().mockReturnValue(
      of({
        kind: 'COIN',
        name: 'x',
        symbol: null,
        analyses: [],
        pending: [],
        failures: [],
        providers: [],
      }),
    );
  });

  it('lists the groups with favorite groups on top, and offers Add group and Add coin but no import or export', () => {
    render();

    expect(heads()).toEqual(['Layer 1', 'DeFi']);
    expect(text()).toContain('Favorite groups');
    expect(text()).not.toContain('Favorite coins');
    expect(text()).toContain('Add group');
    expect(text()).toContain('Add coin');
    expect(text()).not.toContain('Import');
    expect(text()).not.toContain('Export');
  });

  it('opens a group to show its coins and the analysis of the group', () => {
    render();

    click('.etf-group-head .sector-pick', 'Layer 1');

    expect(symbols()).toEqual(['BTC', 'ETH']);
    expect(getAnalyses).toHaveBeenCalledWith(expect.objectContaining({ kind: 'GROUP', name: 'Layer 1', symbols: ['BTC', 'ETH'] }));
    expect(page.querySelector('app-crypto-analysis')).not.toBeNull();
  });

  it('shows the analysis of the coin that is picked', () => {
    render();
    click('.etf-group-head .sector-pick', 'Layer 1');

    click('.industry-list:not(.favorite-list) .sector-pick', 'BTC');

    expect(getAnalyses).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'COIN', name: 'Bitcoin', symbol: 'BTC' }));
  });

  it('opens a favorite group in the list on top to show all its coins and its analysis, leaving the main list closed', () => {
    render();

    click('[data-group-star="f-2"] + .sector-pick', 'DeFi');

    expect(page.querySelector('[data-group-star="f-2"] + .sector-pick')!.getAttribute('aria-expanded')).toBe('true');
    expect([...page.querySelectorAll('.favorite-list .sector-name')].map((n) => n.textContent!.trim())).toEqual(['UNI']);
    expect(symbols()).toEqual([]);
    expect(getAnalyses).toHaveBeenCalledWith(expect.objectContaining({ kind: 'GROUP', name: 'DeFi' }));

    click('[data-group-star="f-2"] + .sector-pick', 'DeFi');
    expect(page.querySelector('.favorite-list')).toBeNull();
  });

  it('keeps a starred coin under its own group and has no separate list of favorite coins', () => {
    render();
    click('.etf-group-head .sector-pick', 'Layer 1');

    expect(symbols()).toEqual(['BTC', 'ETH']);
    expect(page.querySelector('[data-star="1-11"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('saves a group moved with the keyboard', () => {
    render();

    page
      .querySelector('[data-move-group="1"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(heads()).toEqual(['DeFi', 'Layer 1']);
    expect(saveGroupOrder).toHaveBeenCalledWith([2, 1]);
  });

  it('puts a star back and says why when saving it fails', () => {
    render();
    click('.etf-group-head .sector-pick', 'Layer 1');
    setCoinFavorite.mockReturnValue(throwError(() => new Error('down')));

    (page.querySelector('[data-star="1-10"]') as HTMLElement).click();
    fixture.detectChanges();

    expect(setCoinFavorite).toHaveBeenCalledWith(10, true);
    expect(page.querySelector('[data-star="1-10"]')!.getAttribute('aria-pressed')).toBe('false');
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('could not be saved');
  });

  it('tells the user when the coins cannot be loaded', () => {
    getCatalog.mockReturnValue(throwError(() => new Error('down')));
    render();

    expect(text()).toContain('The coins could not be loaded.');
  });
});
