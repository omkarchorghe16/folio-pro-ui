import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldingPricesService } from '../../core/portfolio/holding-prices.service';
import { StockHoldingsService } from '../../core/portfolio/stock-holdings.service';
import { StockHoldingsPanelComponent } from './stock-holdings-panel.component';

describe('StockHoldingsPanelComponent: deleting a holding', () => {
  const deleteHolding = vi.fn();

  beforeEach(() => {
    deleteHolding.mockReset().mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StockHoldingsService,
          useValue: { listHoldings: () => of([{ id: 5, symbol: 'AAPL', name: 'Apple', quantity: 1, averagePrice: 100 }]), deleteHolding },
        },
        provideRouter([]),
        { provide: HoldingPricesService, useValue: { getPrices: () => of([]), loadPrices: () => of([]), isNseOpen: () => false } },
      ],
    });
  });

  function open() {
    const fixture = TestBed.createComponent(StockHoldingsPanelComponent);
    fixture.componentRef.setInput('market', 'US');
    vi.spyOn(fixture.componentInstance, 'loadPrices').mockImplementation(() => undefined);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const press = (name: string) => {
      [...root.querySelectorAll('button')].find((button) => button.textContent!.trim() === name)!.click();
      fixture.detectChanges();
    };
    return { root, press };
  }

  it('asks in the app popup and deletes nothing when cancelled', () => {
    const { root, press } = open();

    press('Remove');
    expect(root.querySelector('dialog')?.textContent).toContain('Delete AAPL?');
    press('Cancel');

    expect(root.querySelector('dialog')).toBeNull();
    expect(deleteHolding).not.toHaveBeenCalled();
  });

  it('deletes the holding once confirmed', () => {
    const { root, press } = open();

    press('Remove');
    press('Delete');

    expect(deleteHolding).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'US', 5);
    expect(root.querySelector('dialog')).toBeNull();
  });
});
