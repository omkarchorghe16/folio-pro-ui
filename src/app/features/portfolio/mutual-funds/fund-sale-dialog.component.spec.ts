import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MfPurchase, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { MutualFundSalesService } from '../../../core/mutual-funds/mutual-fund-sales.service';
import { MutualFundService } from '../../../core/mutual-funds/mutual-fund.service';
import { toEntry } from '../../mutual-funds/mf-entry';
import { FundPortfolioStore } from './fund-portfolio-store';
import { FundSaleDialogComponent } from './fund-sale-dialog.component';

const TODAY = '2026-04-10';
const plan = { schemeCode: '100001', planType: 'DIRECT' as const, name: 'Sample Fund', nav: 30, navDate: '2026-04-09' };
const purchase: MfPurchase = {
  ...plan,
  id: 1,
  userId: 1,
  fundName: 'Sample Fund',
  purchaseDate: '2025-01-10',
  amount: 2000,
  units: 100,
};
const saved: MfSale = { ...plan, id: 5, userId: 1, fundName: 'Sample Fund', saleDate: '2026-02-10', units: 40, amount: 1000 };

describe('FundSaleDialogComponent', () => {
  const createSale = vi.fn();
  const updateSale = vi.fn();
  const getInstalments = vi.fn();
  const onSaved = vi.fn();
  let fixture: ComponentFixture<FundSaleDialogComponent>;
  let element: HTMLElement;

  const settle = (): void => {
    fixture.detectChanges();
    vi.advanceTimersByTime(500);
    fixture.detectChanges();
  };
  const open = (sale: MfSale | null = null, bought: MfPurchase = purchase): void => {
    const store = { entries: signal([toEntry(bought, null, TODAY)]), sales: signal(sale ? [sale] : []) };
    TestBed.configureTestingModule({
      providers: [
        { provide: FundPortfolioStore, useValue: store },
        { provide: MutualFundSalesService, useValue: { createSale, updateSale } },
        { provide: MutualFundService, useValue: { getInstalments } },
      ],
    });
    fixture = TestBed.createComponent(FundSaleDialogComponent);
    fixture.componentRef.setInput('plan', plan);
    fixture.componentRef.setInput('sale', sale);
    fixture.componentInstance.saved.subscribe(onSaved);
    element = fixture.nativeElement as HTMLElement;
    settle();
  };
  const field = (label: string): HTMLInputElement | HTMLSelectElement =>
    [...element.querySelectorAll('label')].find((each) => each.textContent!.includes(label))!.querySelector('input, select')!;
  const type = (label: string, value: string): void => {
    const target = field(label);
    target.value = value;
    target.dispatchEvent(new Event(target.tagName === 'SELECT' ? 'change' : 'input'));
    settle();
  };
  const save = (): void => {
    [...element.querySelectorAll('button')].find((button) => button.textContent!.includes('Save'))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 3, 10) });
    vi.clearAllMocks();
    createSale.mockReturnValue(of(saved));
    updateSale.mockReturnValue(of(saved));
    getInstalments.mockReturnValue(of([]));
  });
  afterEach(() => vi.useRealTimers());

  it('sells everything at the latest NAV while the day has none yet', () => {
    open();
    type('How much did you sell', 'all');

    expect(field('Units sold').value).toBe('100');
    expect(field('Amount received').value).toBe('3000');
    expect(element.textContent).toContain('After this sale you hold no units of this fund.');
    expect(element.textContent).toContain('a profit of ₹1,000 (+50.00%)');
    save();
    expect(createSale).toHaveBeenCalledWith({
      schemeCode: '100001',
      planType: 'DIRECT',
      fundName: 'Sample Fund',
      saleDate: TODAY,
      units: 100,
      amount: 3000,
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('uses the NAV of the day of the sale, and keeps an amount that was typed', () => {
    open();
    type('How much did you sell', 'all');
    getInstalments.mockReturnValue(of([{ date: '2026-01-10', navDate: '2026-01-12', nav: 25, amount: 1, units: 0.04 }]));
    type('Date of the sale', '2026-01-10');
    expect(field('Amount received').value).toBe('2500');

    type('Amount received', '2475');
    type('Units sold', '99');
    expect(field('How much did you sell').value).toBe('units');
    expect(field('Amount received').value).toBe('2475');
    type('Amount received', '');
    expect(field('Amount received').value).toBe('');
    save();
    expect(element.textContent).toContain('Enter the amount you received');
    type('Units sold', '50');
    expect(field('Amount received').value).toBe('1250');
  });

  it('refuses more than was held, a day before the purchase and a day to come', () => {
    open();
    type('Units sold', '101');
    save();
    expect(element.textContent).toContain('at most 100 units');
    type('Units sold', '60');
    expect(element.textContent).not.toContain('at most 100 units');
    type('Amount received', '500');
    expect(element.textContent).toContain('These units cost ₹1,200: a loss of ₹700');
    type('Date of the sale', '2024-01-10');
    save();
    expect(element.textContent).toContain('No units are known');
    type('Date of the sale', '2026-04-11');
    save();
    expect(element.textContent).toContain('today or earlier');
    expect(createSale).not.toHaveBeenCalled();
  });

  it('works out the units from the amount received, and shows what stays in the fund', () => {
    open();
    expect(element.textContent).toContain('You had 100 units on that day.');
    save();
    expect(element.textContent).toContain('Units must be a number above 0');

    type('How much did you sell', 'amount');
    type('Amount received', '900');
    expect(field('Units sold').value).toBe('30');
    expect(element.textContent).toContain('These units cost ₹600: a profit of ₹300 (+50.00%)');
    expect(element.textContent).toContain('After this sale you hold 70 units: ₹1,400 invested, now worth ₹2,100 (+50.00%).');
    type('Amount received', '3300');
    save();
    expect(element.textContent).toContain('at most 100 units');
    type('Amount received', 'abc');
    save();
    expect(element.textContent).toContain('Enter the amount you received');
    expect(createSale).not.toHaveBeenCalled();

    // Units of the statement, after an exit load.
    type('Amount received', '900');
    type('Units sold', '30.5');
    save();
    expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ units: 30.5, amount: 900 }));
  });

  it('keeps the figures when the drop-down changes', () => {
    open();
    type('Units sold', '20');
    type('How much did you sell', 'amount');
    expect([field('Amount received').value, field('Units sold').value]).toEqual(['600', '20']);
    type('Amount received', '1500');
    type('How much did you sell', 'units');
    expect([field('Units sold').value, field('Amount received').value]).toEqual(['50', '1500']);
    // The amount was worked out, so it follows the units again.
    type('Units sold', '60');
    expect(field('Amount received').value).toBe('1800');
  });

  it('changes a saved sale, whose own units can be sold again', () => {
    open(saved);
    expect(field('Units sold').value).toBe('40');
    expect(field('Amount received').value).toBe('1000');
    type('Units sold', '100');
    save();
    expect(updateSale).toHaveBeenCalledWith(5, { saleDate: '2026-02-10', units: 100, amount: 1000 });
  });

  it('stays open with the reason when saving fails, and mentions a running SIP', () => {
    open(null, { ...purchase, investmentType: 'SIP', sipAmount: 500, totalsDate: TODAY });
    expect(element.textContent).toContain('This fund has a running SIP');
    type('How much did you sell', 'all');
    createSale.mockReturnValue(throwError(() => new Error('x')));
    save();
    expect(element.textContent).toContain('Your sale could not be saved.');
    expect(onSaved).not.toHaveBeenCalled();
  });
});
