import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PortfolioMonth } from '../../core/portfolio/portfolio-entries.models';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { PortfolioEntryDialogComponent } from './portfolio-entry-dialog.component';

function month(extra: Partial<PortfolioMonth> = {}): PortfolioMonth {
  return {
    userId: 1,
    country: 'US',
    currency: 'USD',
    month: '2026-12',
    saved: true,
    assetTypes: [
      { assetType: 'STOCKS', name: 'Stocks', hidden: false },
      { assetType: 'BONDS', name: 'Bonds', hidden: false },
      { assetType: 'GOLD', name: 'Gold', hidden: true },
    ],
    subAssetTypes: [{ subAssetType: 'SUB_A', assetType: 'BONDS', name: 'Treasury', hidden: false }],
    entries: [
      { assetType: 'STOCKS', investedAmount: 100, currentValue: 150 },
      { assetType: 'BONDS', subAssetType: 'SUB_A', investedAmount: 10, currentValue: 12 },
    ],
    ...extra,
  };
}

describe('PortfolioEntryDialogComponent', () => {
  const getMonth = vi.fn();
  const saveMonth = vi.fn();
  let fixture: ComponentFixture<PortfolioEntryDialogComponent>;
  let page: HTMLElement;

  function render(loaded = month()): void {
    getMonth.mockReturnValue(of(loaded));
    saveMonth.mockReturnValue(of(loaded));
    TestBed.configureTestingModule({
      imports: [PortfolioEntryDialogComponent],
      providers: [{ provide: PortfolioEntriesService, useValue: { getMonth, saveMonth } }],
    });
    fixture = TestBed.createComponent(PortfolioEntryDialogComponent);
    fixture.componentRef.setInput('market', 'US');
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const input = (code: string, field: string) => page.querySelector<HTMLInputElement>(`#entry-${code}-${field}`)!;
  const type = (code: string, field: string, value: string): void => {
    input(code, field).value = value;
    input(code, field).dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const press = (label: string): void => {
    const button = [...page.querySelectorAll('button')].find(
      (one) => one.getAttribute('aria-label') === label || one.textContent!.trim() === label,
    );
    button!.click();
    fixture.detectChanges();
  };
  const popup = () => page.querySelector('app-confirm dialog');
  const submit = (): void => {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  const alertText = () => page.querySelector('[role="alert"]')?.textContent?.trim();
  const saved = () => saveMonth.mock.calls[0][3];

  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = vi.fn();
  });

  it('fills in the loaded amounts, sums sub asset types and leaves hidden types out', () => {
    render();

    expect(input('STOCKS', 'invested').value).toBe('100');
    expect(input('SUB_A', 'value').value).toBe('12');
    expect(input('BONDS', 'invested')).toBeNull();
    expect(input('GOLD', 'name')).toBeNull();
    expect(page.textContent).toContain('Show hidden types (1)');
    expect(page.querySelector('.dialog-totals')!.textContent).toContain('$110');
  });

  it('saves the typed amounts and only the types that changed', () => {
    render();
    type('STOCKS', 'invested', '200');
    type('STOCKS', 'name', 'Shares');
    submit();

    expect(saved().entries).toEqual([
      { assetType: 'STOCKS', investedAmount: 200, currentValue: 150 },
      { assetType: 'BONDS', subAssetType: 'SUB_A', investedAmount: 10, currentValue: 12 },
    ]);
    expect(saved().assetTypes).toEqual([{ assetType: 'STOCKS', name: 'Shares', hidden: false }]);
    expect(saved().subAssetTypes).toEqual([]);
  });

  it('rejects an amount that is not a number, one amount without the other and a repeated name', () => {
    render();
    type('STOCKS', 'value', 'abc');
    submit();
    expect(alertText()).toBe('Stocks: enter both amounts as numbers of 0 or more, with at most two decimals.');

    type('STOCKS', 'value', '150');
    type('BONDS', 'name', 'stocks');
    submit();
    expect(alertText()).toBe('There is more than one asset type named Stocks.');
    expect(saveMonth).not.toHaveBeenCalled();
  });

  it('moves the own amounts to a new sub asset type and back when it is removed', () => {
    render();
    press('Add sub asset type to Stocks');
    const sub = page.querySelector<HTMLInputElement>('input[id^="entry-SUB_"][id$="-name"]:not(#entry-SUB_A-name)')!;
    const code = sub.id.slice('entry-'.length, -'-name'.length);
    expect(input(code, 'invested').value).toBe('100');
    expect(input('STOCKS', 'invested')).toBeNull();

    press('Delete Stocks, new sub asset type');

    expect(input('STOCKS', 'invested').value).toBe('100');
  });

  it('clears the amounts of a deleted type and hides it with the next save', () => {
    render();
    press('Delete Bonds');
    expect(popup()!.textContent).toContain('Bonds and its 1 sub asset type will be deleted. Amounts are removed when you save.');
    press('Delete');
    expect(popup()).toBeNull();
    submit();

    expect(saved().entries).toEqual([{ assetType: 'STOCKS', investedAmount: 100, currentValue: 150 }]);
    expect(saved().assetTypes).toEqual([{ assetType: 'BONDS', name: 'Bonds', hidden: true }]);
    // Its sub asset type loses its amounts but is not hidden itself.
    expect(saved().subAssetTypes).toEqual([]);
  });

  it('keeps a type when its delete is cancelled', () => {
    render();
    press('Delete Bonds');
    popup()!.querySelector('button')!.click();
    fixture.detectChanges();

    expect(popup()).toBeNull();
    expect(input('SUB_A', 'invested').value).toBe('10');
  });

  it('asks before it removes every entry', () => {
    render(month({ subAssetTypes: [], entries: [{ assetType: 'STOCKS', investedAmount: 100, currentValue: 150 }] }));
    type('STOCKS', 'invested', '');
    type('STOCKS', 'value', '');
    submit();
    expect(popup()!.textContent).toContain('Remove all current US entries?');
    expect(saveMonth).not.toHaveBeenCalled();

    press('Remove all');
    expect(saved().entries).toEqual([]);
  });

  it('closes at once without changes, and asks before it discards some', () => {
    render();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    press('Cancel');
    expect(closed).toBe(1);

    type('STOCKS', 'invested', '200');
    press('Cancel');
    expect(popup()!.textContent).toContain('Discard your changes?');
    expect(closed).toBe(1);
    press('Discard');
    expect(closed).toBe(2);
  });

  it('keeps the amounts of a saved month when a type is hidden', () => {
    render();
    press('Hide Stocks');
    submit();

    expect(saved().assetTypes).toEqual([{ assetType: 'STOCKS', name: 'Stocks', hidden: true }]);
    expect(saved().entries[0]).toEqual({ assetType: 'STOCKS', investedAmount: 100, currentValue: 150 });
  });

  it('clears suggested amounts on hiding and brings them back on showing', () => {
    render(month({ saved: false, sourceMonth: '2026-11' }));
    expect(page.textContent).toContain('Filled in with your last saved amounts');

    press('Hide Stocks');
    expect(input('STOCKS', 'invested').value).toBe('');

    press('Show Stocks');
    expect(input('STOCKS', 'invested').value).toBe('100');
  });

  it('locks the dialog when the amounts cannot be loaded', () => {
    getMonth.mockReturnValue(throwError(() => new Error('down')));
    TestBed.configureTestingModule({
      imports: [PortfolioEntryDialogComponent],
      providers: [{ provide: PortfolioEntriesService, useValue: { getMonth, saveMonth } }],
    });
    fixture = TestBed.createComponent(PortfolioEntryDialogComponent);
    fixture.componentRef.setInput('market', 'US');
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    expect(alertText()).toBe('The amounts could not be loaded.');
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });
});
