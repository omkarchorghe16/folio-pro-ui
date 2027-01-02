import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { IndiaIpoDetail, IpoListing } from '../../core/ipo/ipo.models';
import { IpoPreferencesService } from '../../core/ipo/ipo-preferences.service';
import { IpoService } from '../../core/ipo/ipo.service';
import { IpoComponent } from './ipo.component';

function ipo(extra: Partial<IpoListing>): IpoListing {
  return { market: 'US', id: 'a', name: 'Acme', status: 'expected', date: '2099-12-08', currency: 'USD', ...extra };
}

describe('IpoComponent', () => {
  const listUsIpos = vi.fn();
  const getUsDetail = vi.fn();
  const listIndiaIpos = vi.fn();
  const getIndiaDetail = vi.fn();
  const getAnalyses = vi.fn();
  const listFavoriteIds = vi.fn();
  const setFavorite = vi.fn();
  const getOrder = vi.fn();
  const saveOrder = vi.fn();
  let fixture: ComponentFixture<IpoComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [IpoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: IpoService, useValue: { listUsIpos, getUsDetail, listIndiaIpos, getIndiaDetail, getAnalyses } },
        { provide: IpoPreferencesService, useValue: { listFavoriteIds, setFavorite, getOrder, saveOrder } },
      ],
    });
    fixture = TestBed.createComponent(IpoComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, selector: string, label: string): void => {
    [...page.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    sessionStorage.clear();
    listFavoriteIds.mockReset().mockReturnValue(of([]));
    setFavorite.mockReset().mockReturnValue(of(undefined));
    getOrder.mockReset().mockReturnValue(of([]));
    saveOrder.mockReset().mockReturnValue(of(undefined));
    getAnalyses.mockReset().mockReturnValue(of({ market: 'US', id: 'a', analyses: [], pending: [], failures: [], providers: [] }));
    listUsIpos.mockReset().mockReturnValue(
      of([
        ipo({ id: 'FBLLU', symbol: 'FBLLU', name: 'Football Manager SPAC', priceLow: 10, priceHigh: 10, offerSize: 115_000_000 }),
        ipo({
          id: 'racv',
          symbol: 'RACV',
          name: 'Research Alliance Corp V',
          status: 'priced',
          date: '2026-12-02',
          priceLow: 10,
          priceHigh: 10,
        }),
      ]),
    );
    getUsDetail.mockReset().mockReturnValue(of({ symbol: 'RACV', currentPrice: 10.37, name: 'Research Alliance' }));
    listIndiaIpos.mockReset().mockImplementation((status: string) =>
      of(
        status === 'open'
          ? [
              ipo({
                market: 'India',
                id: 'gujarat',
                symbol: 'GUJVICTORY',
                name: 'Gujarat Victory Forging',
                status: 'open',
                currency: 'INR',
                issueType: 'regular',
                priceLow: 142,
                priceHigh: 152,
                offerSize: 2_810_000_000,
              }),
            ]
          : [],
      ),
    );
    getIndiaDetail.mockReset().mockReturnValue(
      of({
        listing: ipo({ market: 'India', id: 'gujarat', name: 'Gujarat Victory Forging', status: 'open', currency: 'INR' }),
        lotSize: 98,
        cutOffPrice: 152,
        rhpUrl: 'https://example.test/rhp.html',
        timeline: { applicationStartDate: '2026-12-07', allotmentDate: '2099-12-11' },
      } satisfies IndiaIpoDetail),
    );
  });

  it('lists the US calendar by status with counts and opens the first status that has IPOs', () => {
    const page = render();

    expect(listUsIpos).toHaveBeenCalledTimes(1);
    const list = text(page.querySelector<HTMLElement>('.sector-list')!);
    expect(list).toContain('Football Manager SPAC');
    expect(list).not.toContain('Research Alliance Corp V');
    expect(text(page)).toContain('Expected 1');
    expect(text(page)).toContain('Priced 1');
  });

  it('opens an IPO of another status from the default view, shows that status beside it, and comes back with Home', () => {
    const page = render();

    click(page, 'app-ipo-landing button', 'Research Alliance Corp V');

    expect(page.querySelector('app-ipo-detail')!.textContent).toContain('Research Alliance Corp V');
    expect(text(page.querySelector<HTMLElement>('.sector-list')!)).toContain('Research Alliance Corp V');
    click(page, 'app-menu-home button', 'Home');
    expect(page.querySelector('app-ipo-landing')).not.toBeNull();
  });

  it('shows the details of the picked IPO and fetches them once', () => {
    const page = render();
    click(page, '.ipo-tab', 'Priced');

    click(page, '.ipo-pick', 'Research Alliance Corp V');

    expect(getUsDetail).toHaveBeenCalledWith('RACV');
    expect(text(page)).toContain('Trading now');
    expect(text(page)).toContain('$10.37');
  });

  it('loads the four India statuses and shows timeline and documents of the picked IPO', () => {
    const page = render();

    click(page, 'app-market-toggle button', 'India');

    expect(listIndiaIpos.mock.calls.map((call) => call[0])).toEqual(['upcoming', 'open', 'closed', 'listed']);
    expect(text(page)).toContain('Open now 1');
    click(page, '.ipo-pick', 'Gujarat Victory Forging');
    expect(getIndiaDetail).toHaveBeenCalledWith('gujarat');
    expect(text(page)).toContain('Timeline');
    expect(text(page)).toContain('Red herring prospectus (RHP)');
    expect(text(page)).toContain('98 shares');
  });

  it('says which part failed and still shows the rest', () => {
    listIndiaIpos.mockImplementation((status: string) => (status === 'closed' ? throwError(() => ({ status: 429 })) : of([])));

    const page = render();
    click(page, 'app-market-toggle button', 'India');

    expect(text(page)).toContain('The closed IPOs could not be loaded. The data provider is busy');
  });

  it('says so when the US calendar cannot be loaded', () => {
    listUsIpos.mockReturnValue(throwError(() => ({ status: 0 })));

    expect(text(render())).toContain('The US IPOs could not be loaded. The market data service (port 8082) is not reachable.');
  });

  describe('favorites and order', () => {
    const three = () =>
      listUsIpos.mockReturnValue(
        of([
          ipo({ id: 'a', symbol: 'A', name: 'Alpha Corp', date: '2099-12-01' }),
          ipo({ id: 'b', symbol: 'B', name: 'Beta Corp', date: '2099-12-02' }),
          ipo({ id: 'c', symbol: 'C', name: 'Gamma Corp', date: '2099-12-03' }),
          ipo({ id: 'd', symbol: 'D', name: 'Delta Corp', status: 'priced', date: '2026-12-02' }),
        ]),
      );
    const names = (page: HTMLElement) => [...page.querySelectorAll('.ipo-pick .sector-name')].map((n) => n.textContent!.trim());
    const key = (page: HTMLElement, id: string, name: string): void => {
      page
        .querySelector(`[data-move-id="${id}"]`)!
        .dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };

    it('lists the saved favorites first under their own heading', () => {
      three();
      listFavoriteIds.mockReturnValue(of(['c']));

      const page = render();

      expect(listFavoriteIds).toHaveBeenCalledWith('US');
      expect(names(page)).toEqual(['Gamma Corp', 'Alpha Corp', 'Beta Corp']);
      expect(text(page)).toContain('Favorites');
      expect(text(page)).toContain('Other IPOs');
      expect(page.querySelector('[data-ipo-id="c"]')!.getAttribute('aria-pressed')).toBe('true');
    });

    it('saves a new favorite at once and puts the IPO back with the reason when saving fails', () => {
      three();
      const page = render();

      (page.querySelector('[data-ipo-id="b"]') as HTMLElement).click();
      fixture.detectChanges();

      expect(setFavorite).toHaveBeenCalledWith('US', 'b', true);
      expect(names(page)[0]).toBe('Beta Corp');

      setFavorite.mockReturnValue(throwError(() => ({ status: 0 })));
      (page.querySelector('[data-ipo-id="a"]') as HTMLElement).click();
      fixture.detectChanges();

      expect(page.querySelector('[data-ipo-id="a"]')!.getAttribute('aria-pressed')).toBe('false');
      expect(text(page)).toContain('The favorite Alpha Corp could not be saved.');
    });

    it('shows the saved order, with new IPOs after the ones it names', () => {
      three();
      getOrder.mockReturnValue(of(['c', 'a']));

      const page = render();

      expect(names(page)).toEqual(['Gamma Corp', 'Alpha Corp', 'Beta Corp']);
      expect(text(page)).toContain('Reset to date order');
    });

    it('moves an IPO with the arrow keys and saves the order of every loaded IPO', () => {
      three();
      const page = render();

      key(page, 'a', 'ArrowDown');

      expect(names(page)).toEqual(['Beta Corp', 'Alpha Corp', 'Gamma Corp']);
      expect(saveOrder).toHaveBeenCalledWith('US', ['b', 'a', 'c', 'd']);
      expect(text(page)).toContain('Alpha Corp moved to position 2 of 3.');
      key(page, 'a', 'Home');
      expect(names(page)[0]).toBe('Alpha Corp');
    });

    it('does not move an IPO within the filtered list or before the saved order is known', () => {
      three();
      getOrder.mockReturnValue(new Subject());
      const page = render();

      expect((page.querySelector('[data-move-id="a"]') as HTMLButtonElement).disabled).toBe(true);
      key(page, 'a', 'ArrowDown');

      expect(saveOrder).not.toHaveBeenCalled();
    });

    it('tells when the order cannot be saved and saves it again on request', () => {
      three();
      saveOrder.mockReturnValueOnce(throwError(() => ({ status: 0 })));
      const page = render();

      key(page, 'a', 'ArrowDown');

      expect(text(page)).toContain('The IPO order could not be saved.');
      click(page, '.research-button', 'Try again');
      expect(saveOrder).toHaveBeenCalledTimes(2);
    });

    it('puts the list back to date order with Reset', () => {
      three();
      getOrder.mockReturnValue(of(['c', 'a']));
      const page = render();

      click(page, '.research-button', 'Reset to date order');

      expect(saveOrder).toHaveBeenCalledWith('US', []);
      expect(names(page)).toEqual(['Alpha Corp', 'Beta Corp', 'Gamma Corp']);
    });
  });
});
