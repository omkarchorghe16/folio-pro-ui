import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MfInstalment, MfInstalmentQuery, MfPurchase } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundPurchasesService } from '../../core/mutual-funds/mutual-fund-purchases.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { MfPurchaseDialogComponent } from './mf-purchase-dialog.component';

const sip: MfPurchase = {
  id: 8,
  userId: 1,
  schemeCode: '100001',
  fundName: 'Sample Fund',
  planType: 'DIRECT',
  investmentType: 'SIP',
  purchaseDate: '2026-01-05',
  sipAmount: 5000,
};

describe('MfPurchaseDialogComponent', () => {
  const listPurchases = vi.fn();
  const createPurchase = vi.fn();
  const updatePurchase = vi.fn();
  const getInstalments = vi.fn();
  const saved = vi.fn();
  let fixture: ComponentFixture<MfPurchaseDialogComponent>;
  let element: HTMLElement;

  /** Past the pause after typing. */
  const settle = (): void => {
    fixture.detectChanges();
    vi.advanceTimersByTime(500);
    fixture.detectChanges();
  };
  const open = (inputs: { purchase?: MfPurchase; isNew?: boolean } = {}): void => {
    fixture = TestBed.createComponent(MfPurchaseDialogComponent);
    fixture.componentRef.setInput('schemeCode', '100001');
    fixture.componentRef.setInput('fundName', 'Sample Fund');
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.componentInstance.saved.subscribe(saved);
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
  const press = (text: string): void => {
    [...element.querySelectorAll('button')].find((button) => button.textContent!.includes(text))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 3, 10) });
    saved.mockReset();
    listPurchases.mockReset().mockReturnValue(of([]));
    createPurchase.mockReset().mockReturnValue(of({}));
    updatePurchase.mockReset().mockReturnValue(of({}));
    // Two months at a NAV of 20, or one purchase.
    getInstalments.mockReset().mockImplementation(({ amount, startDate, endDate }: MfInstalmentQuery) => {
      const dates = endDate === startDate ? [startDate] : ['2026-01-05', '2026-02-05'];
      return of(dates.map((date): MfInstalment => ({ date, navDate: date, nav: 20, amount, units: amount / 20 })));
    });
    TestBed.configureTestingModule({
      imports: [MfPurchaseDialogComponent],
      providers: [
        { provide: MutualFundPurchasesService, useValue: { listPurchases, createPurchase, updatePurchase } },
        { provide: MutualFundService, useValue: { getInstalments } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('saves a SIP from its start date and monthly amount, and shows what it came to', () => {
    open();
    type('How did you invest?', 'SIP');
    type('SIP start date', '2026-01-05');
    type('SIP amount per month', '5,000');
    expect(element.textContent).toContain('₹10,000 invested, 500 units, average price ₹20');
    press('Save');

    expect(createPurchase).toHaveBeenCalledWith({
      schemeCode: '100001',
      fundName: 'Sample Fund',
      planType: 'DIRECT',
      investmentType: 'SIP',
      purchaseDate: '2026-01-05',
      amount: null,
      units: null,
      sipAmount: 5000,
      sipEndDate: null,
      totalsDate: null,
    });
    expect(saved).toHaveBeenCalledOnce();
  });

  it('works out the amount from units and average price without type or date', () => {
    open();
    type('Units allotted', '100');
    type('Average price', '45.5');
    press('Save');

    expect(createPurchase.mock.lastCall![0]).toMatchObject({ investmentType: null, purchaseDate: null, amount: 4550, units: 100 });
  });

  it('takes the NAV of the day when only the units of a dated purchase are typed', () => {
    open();
    type('Date of purchase', '2026-01-05');
    type('Units allotted', '100');
    expect(element.textContent).toContain('₹20');
    press('Save');

    expect(createPurchase.mock.lastCall![0]).toMatchObject({ amount: 2000, units: 100 });
  });

  it('opens with what was saved for the fund, and can add another entry', () => {
    const other = { ...sip, id: 9, schemeCode: '200002' };
    const lump: MfPurchase = { ...sip, id: 3, investmentType: 'LUMP_SUM', amount: 900, units: 30, sipAmount: null };
    listPurchases.mockReturnValue(of([lump, other, sip]));
    open();

    expect(element.textContent).toContain('Change your investment');
    expect(field('SIP amount per month').value).toBe('5000');
    expect(field('Your investments in this fund').querySelectorAll('option')).toHaveLength(3);
    type('Your investments in this fund', '3');
    expect(field('Amount invested').value).toBe('900');
    expect(field('Average price').value).toBe('30');
    // The shown average follows the amount and is not taken as typed.
    type('Amount invested', '1200');
    press('Save');
    expect(updatePurchase).toHaveBeenCalledWith(3, expect.objectContaining({ amount: 1200, units: 30 }));

    open();
    type('Your investments in this fund', '');
    expect(field('Amount invested').value).toBe('');
    type('Amount invested', '700');
    press('Save');
    expect(createPurchase.mock.lastCall![0]).toMatchObject({ amount: 700 });
  });

  it('keeps the past when the monthly amount changes, unless the past is to be corrected', () => {
    open({ purchase: sip });
    type('SIP amount per month', '7000');
    press('Save');
    expect(updatePurchase).toHaveBeenCalledWith(
      8,
      expect.objectContaining({ sipAmount: 7000, amount: 10000, units: 500, totalsDate: '2026-02-05', purchaseDate: '2026-01-05' }),
    );

    open({ purchase: sip });
    type('SIP amount per month', '7000');
    type('The new amount counts', 'always');
    press('Save');
    expect(updatePurchase.mock.lastCall![1]).toMatchObject({ sipAmount: 7000, amount: null, units: null, totalsDate: null });
  });

  it('counts totals from a new statement up to today', () => {
    open({ purchase: { ...sip, amount: 5000, units: 240, totalsDate: '2026-01-31' } });
    type('Units allotted', '490');
    type('Amount invested', '10000');
    press('Save');

    expect(updatePurchase.mock.lastCall![1]).toMatchObject({ amount: 10000, units: 490, totalsDate: '2026-04-10' });
  });

  it('stops a SIP', () => {
    open({ purchase: sip });
    type('still running', 'no');
    press('Save');
    expect(element.textContent).toContain('Enter the date of the last instalment');
    type('Date of the last instalment', '2026-02-05');
    press('Save');

    expect(updatePurchase.mock.lastCall![1]).toMatchObject({ sipEndDate: '2026-02-05', sipAmount: 5000 });
  });

  it('can be saved without past NAVs, but does not change the past blindly', () => {
    getInstalments.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    open({ purchase: sip });
    expect(element.textContent).toContain('Past NAVs of this plan are not available');
    type('SIP amount per month', '7000');
    press('Save');
    expect(updatePurchase).not.toHaveBeenCalled();
    expect(element.textContent).toContain('is not known yet');
    type('SIP amount per month', '5000');
    press('Save');
    expect(updatePurchase).toHaveBeenCalledOnce();
  });

  it('says when saved entries could not be loaded, and stays open when saving fails', () => {
    listPurchases.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    createPurchase.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    open();
    expect(element.textContent).toContain('What you saved before could not be loaded');
    type('Amount invested', '700');
    press('Save');

    expect(element.querySelectorAll('[role=alert]').length).toBeGreaterThan(0);
    expect(saved).not.toHaveBeenCalled();
  });
});
