import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { StockHolding } from '../../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../../core/portfolio/stock-holdings.service';
import { toHoldingRow } from '../../dashboard/holding-calculations';
import { StockPurchaseDialogComponent } from './stock-purchase-dialog.component';

describe('StockPurchaseDialogComponent', () => {
  it('shows the new average and adds the shares to the holding', () => {
    const buyMore = vi.fn(() => of({}));
    TestBed.configureTestingModule({ providers: [{ provide: StockHoldingsService, useValue: { buyMore } }] });
    const fixture = TestBed.createComponent(StockPurchaseDialogComponent);
    const holding = { id: 5, symbol: 'CHIP', name: 'Chip Makers', assetType: 'STOCK', quantity: 10, averageCost: 100 } as StockHolding;
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('row', toHoldingRow(holding, { symbol: 'CHIP', price: 150, dayChangePercent: null, asOf: null }));
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const [quantity, price] = root.querySelectorAll('input');
    const type = (field: HTMLInputElement, text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const save = () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };

    expect(price.value).toBe('150');
    save();
    expect(root.textContent).toContain('Shares must be a number above 0');
    type(quantity, '5');
    type(price, '130');
    expect(root.textContent).toContain('After this you hold 15 shares, bought for $110 each on average (now $100).');
    save();

    expect(buyMore).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'US', 5, { quantity: 5, price: 130 });
    expect(saved).toHaveBeenCalledOnce();
  });
});
