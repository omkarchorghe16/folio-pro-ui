import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { NseSymbolsService } from '../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { StockHolding } from '../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../core/portfolio/stock-holdings.service';
import { SectorsService } from '../../core/sectors/sectors.service';
import { StockHoldingDialogComponent } from './stock-holding-dialog.component';

const HOLDING: StockHolding = {
  id: 5,
  userId: 7,
  country: 'US',
  currency: 'USD',
  symbol: 'AAPL',
  name: 'Apple Inc.',
  assetType: 'STOCK',
  quantity: 10,
  averageCost: 150.5,
  sector: 'Technology',
};

describe('StockHoldingDialogComponent', () => {
  const createHolding = vi.fn();
  const updateHoldingPosition = vi.fn();
  const usSearch = vi.fn();
  const nseSearch = vi.fn();
  const listSectorNames = vi.fn();
  const findSectorsOfStock = vi.fn();
  let fixture: ComponentFixture<StockHoldingDialogComponent>;
  let component: StockHoldingDialogComponent;
  let page: HTMLElement;
  let saved: number;
  let closed: number;

  function render(market: 'US' | 'India' = 'US', holding: StockHolding | null = null): void {
    TestBed.configureTestingModule({
      imports: [StockHoldingDialogComponent],
      providers: [
        { provide: StockHoldingsService, useValue: { createHolding, updateHoldingPosition } },
        { provide: UsSymbolsService, useValue: { search: usSearch } },
        { provide: NseSymbolsService, useValue: { search: nseSearch } },
        { provide: SectorsService, useValue: { listSectorNames, findSectorsOfStock } },
      ],
    });
    fixture = TestBed.createComponent(StockHoldingDialogComponent);
    fixture.componentRef.setInput('market', market);
    fixture.componentRef.setInput('holding', holding);
    component = fixture.componentInstance;
    saved = 0;
    closed = 0;
    component.saved.subscribe(() => saved++);
    component.closed.subscribe(() => closed++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const submit = (): void => {
    component.save(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };
  const search = (text: string): void => {
    const input = page.querySelector<HTMLInputElement>('input[role="combobox"]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(260);
    fixture.detectChanges();
  };
  const key = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, cancelable: true });
    component.onSearchKey(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    createHolding.mockReset().mockReturnValue(of(HOLDING));
    updateHoldingPosition.mockReset().mockReturnValue(of(HOLDING));
    usSearch.mockReset().mockReturnValue(of([]));
    nseSearch.mockReset().mockReturnValue(of([]));
    listSectorNames.mockReset().mockReturnValue(of(['Energy', 'Technology']));
    findSectorsOfStock.mockReset().mockReturnValue(of({ names: ['Technology'], profileMissing: false }));
    HTMLDialogElement.prototype.showModal = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 7 }));
  });
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.removeItem('folio-session');
  });

  it('opens as a modal; adding starts with a search and the market', () => {
    render();
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(page.querySelector('h2')?.textContent).toBe('Add stock or ETF');
    expect(page.querySelector('.dialog-hint')?.textContent).toBe('US · USD');
    expect(page.querySelector('input[role="combobox"]')).not.toBeNull();
  });

  it('editing fills in the holding and loads its suggested sector', () => {
    render('US', HOLDING);
    expect(page.querySelector('h2')?.textContent).toBe('Edit AAPL');
    expect(component.quantity()).toBe('10');
    expect(component.averageCost()).toBe('150.5');
    expect(component.sector()).toBe('Technology');
    expect(findSectorsOfStock).toHaveBeenCalledWith('US', 'AAPL', 'STOCK');
    expect(page.textContent).not.toContain('Change');
  });

  it('searches the US list after a pause, shows only priceable symbols and picks one with its sector', () => {
    usSearch.mockReturnValue(
      of([
        { symbol: 'AAPL', name: 'Apple Inc.', type: 'EQUITY' },
        { symbol: 'ABR$D', name: 'Preferred', type: 'EQUITY' },
        { symbol: 'SPY', name: null, type: 'ETF' },
      ]),
    );
    render();
    search('a');
    expect(usSearch).toHaveBeenCalledWith('a', 8);
    expect([...page.querySelectorAll('[role="option"] strong')].map((node) => node.textContent)).toEqual(['AAPL', 'SPY']);
    page.querySelector<HTMLElement>('[role="option"]')!.click();
    fixture.detectChanges();
    expect(component.choice()).toEqual({ symbol: 'AAPL', name: 'Apple Inc.', assetType: 'STOCK' });
    expect(component.sector()).toBe('Technology');
    expect(page.textContent).toContain('Change');
  });

  it('uses the NSE list on India', () => {
    nseSearch.mockReturnValue(of([{ symbol: 'NIFTYBEES', name: 'Nippon Nifty', type: 'ETF' }]));
    render('India');
    search('nifty');
    expect(nseSearch).toHaveBeenCalledWith('nifty', 8);
    expect(component.suggestions()[0].assetType).toBe('ETF');
  });

  it('says when nothing matches or the search is unavailable', () => {
    render();
    search('zzzz');
    expect(component.searchStatus()).toContain('No symbols match');
    usSearch.mockReturnValue(throwError(() => new Error('x')));
    search('qqqq');
    expect(component.searchStatus()).toContain('not available');
  });

  it('moves through the suggestions with the arrow keys, picks with Enter and closes the list with Escape', () => {
    usSearch.mockReturnValue(
      of([
        { symbol: 'AAPL', name: 'Apple', type: 'EQUITY' },
        { symbol: 'AMZN', name: 'Amazon', type: 'EQUITY' },
      ]),
    );
    render();
    search('a');
    expect(component.isListOpen()).toBe(true);
    key('ArrowDown');
    key('ArrowDown');
    expect(component.activeIndex()).toBe(1);
    key('ArrowDown');
    expect(component.activeIndex()).toBe(0);
    key('ArrowUp');
    expect(component.activeIndex()).toBe(1);
    const escape = key('Escape');
    expect(component.isListOpen()).toBe(false);
    expect(escape.defaultPrevented).toBe(true);
    key('ArrowDown');
    expect(component.isListOpen()).toBe(true);
    key('ArrowDown');
    key('Enter');
    expect(component.choice()?.symbol).toBe('AAPL');
  });

  it('keeps a sector the person picked when a stock is chosen afterwards', () => {
    findSectorsOfStock.mockReturnValue(of({ names: ['Technology'], profileMissing: true }));
    render();
    component.pickSector({ target: { value: 'Energy' } } as unknown as Event);
    component.choose({ symbol: 'AAPL', name: 'Apple', assetType: 'STOCK' });
    expect(component.sector()).toBe('Energy');
    expect(component.sectorLookup()).toContain('FMP profile of AAPL is not available');
  });

  it('says when no sector is saved or the lookup fails, and blocks Save during the lookup', () => {
    findSectorsOfStock.mockReturnValue(of({ names: [], profileMissing: false }));
    render();
    component.choose({ symbol: 'ZZZ', name: 'Zed', assetType: 'STOCK' });
    expect(component.sectorLookup()).toContain('No sector is saved for ZZZ');
    findSectorsOfStock.mockReturnValue(throwError(() => new Error('x')));
    component.choose({ symbol: 'ZZZ', name: 'Zed', assetType: 'STOCK' });
    expect(component.sectorLookup()).toContain('could not be looked up');
    findSectorsOfStock.mockReturnValue(NEVER);
    component.choose({ symbol: 'YYY', name: 'Why', assetType: 'STOCK' });
    expect(component.lookingUpSector()).toBe(true);
    component.averageCost.set('10');
    submit();
    expect(createHolding).not.toHaveBeenCalled();
  });

  it('can take back the chosen stock and search again', () => {
    render();
    component.choose({ symbol: 'AAPL', name: 'Apple', assetType: 'STOCK' });
    fixture.detectChanges();
    component.clearChoice();
    fixture.detectChanges();
    expect(component.choice()).toBeNull();
    expect(component.sector()).toBe('');
    expect(page.querySelector('input[role="combobox"]')).not.toBeNull();
  });

  it('asks for a stock, then checks quantity and price before saving', () => {
    render();
    submit();
    expect(component.error()).toContain('Pick a stock or ETF');
    component.choose({ symbol: 'AAPL', name: 'Apple', assetType: 'STOCK' });
    component.averageCost.set('abc');
    submit();
    expect(component.error()).toContain('Average buy price');
    component.averageCost.set('10');
    component.quantity.set('0');
    submit();
    expect(component.error()).toContain('Quantity must be');
    expect(createHolding).not.toHaveBeenCalled();
  });

  it('adds a holding for the signed-in person, with money signs and separators ignored, a blank quantity as null', () => {
    render();
    component.choose({ symbol: 'AAPL', name: 'Apple', assetType: 'STOCK' });
    component.averageCost.set('$1,234.50');
    submit();
    expect(createHolding).toHaveBeenCalledWith(7, 'US', {
      symbol: 'AAPL',
      name: 'Apple',
      assetType: 'STOCK',
      quantity: null,
      averageCost: 1234.5,
      sector: 'Technology',
    });
    expect(saved).toBe(1);
  });

  it('updates an existing holding with its new position', () => {
    render('US', HOLDING);
    component.quantity.set('12.5');
    component.averageCost.set('160');
    submit();
    expect(updateHoldingPosition).toHaveBeenCalledWith(7, 'US', 5, { quantity: 12.5, averageCost: 160, sector: 'Technology' });
    expect(createHolding).not.toHaveBeenCalled();
    expect(saved).toBe(1);
  });

  it('shows the failure of a save and allows another try', () => {
    updateHoldingPosition.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    render('US', HOLDING);
    submit();
    expect(component.saving()).toBe(false);
    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).not.toBe('');
    expect(saved).toBe(0);
  });

  it('shows why the sectors could not be loaded and retries', () => {
    listSectorNames.mockReturnValue(throwError(() => new Error('x')));
    render();
    expect(page.textContent).toContain('Sectors could not be loaded');
    listSectorNames.mockReturnValue(of(['Energy']));
    [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Try again'))!.click();
    fixture.detectChanges();
    expect(component.sectorNames()).toEqual(['Energy']);
    expect(component.sectorError()).toBe('');
  });

  it('keeps a saved sector that is not in the list so that editing does not drop it', () => {
    render('US', { ...HOLDING, sector: 'Old sector' });
    expect(component.otherSectors()).toContain('Old sector');
  });

  it('closes from Cancel and Escape, and not while saving', () => {
    render();
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Cancel')!.click();
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(closed).toBe(2);
    component.saving.set(true);
    fixture.detectChanges();
    component.requestClose();
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(closed).toBe(2);
    component.saving.set(false);
    component.requestClose();
    expect(closed).toBe(3);
  });
});
