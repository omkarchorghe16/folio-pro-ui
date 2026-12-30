import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MfPurchase } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundPurchasesService } from '../../core/mutual-funds/mutual-fund-purchases.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { MfPurchaseDialogComponent } from './mf-purchase-dialog.component';

describe('MfPurchaseDialogComponent', () => {
  const createPurchase = vi.fn();
  const updatePurchase = vi.fn();
  const getFund = vi.fn();
  let fixture: ComponentFixture<MfPurchaseDialogComponent>;
  let element: HTMLElement;
  const saved = vi.fn();

  const open = (purchase: MfPurchase | null = null): void => {
    fixture = TestBed.createComponent(MfPurchaseDialogComponent);
    fixture.componentRef.setInput('schemeCode', '100001');
    fixture.componentRef.setInput('fundName', 'Sample Fund');
    fixture.componentRef.setInput('purchase', purchase);
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  };
  const type = (label: string, value: string): void => {
    const field = [...element.querySelectorAll('label')].find((each) => each.textContent!.includes(label))!.querySelector('input, select')!;
    (field as HTMLInputElement).value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    fixture.detectChanges();
  };
  const press = (text: string): void => {
    [...element.querySelectorAll('button')].find((button) => button.textContent!.includes(text))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    saved.mockReset();
    createPurchase.mockReset().mockReturnValue(of({}));
    updatePurchase.mockReset().mockReturnValue(of({}));
    getFund
      .mockReset()
      .mockReturnValue(of({ nav: 25, navDate: '2026-12-24', plans: [{ planType: 'Regular', nav: 20, navDate: '2026-12-24' }] }));
    TestBed.configureTestingModule({
      imports: [MfPurchaseDialogComponent],
      providers: [
        { provide: MutualFundPurchasesService, useValue: { createPurchase, updatePurchase } },
        { provide: MutualFundService, useValue: { getFund } },
      ],
    });
  });

  it('saves the amount without units', () => {
    open();
    type('Date of purchase', '2026-01-05');
    type('Amount invested', '5,000');
    press('Save');

    expect(createPurchase).toHaveBeenCalledWith({
      schemeCode: '100001',
      fundName: 'Sample Fund',
      planType: 'DIRECT',
      purchaseDate: '2026-01-05',
      amount: 5000,
      units: null,
    });
    expect(saved).toHaveBeenCalledOnce();
  });

  it('works out the units at the NAV of the chosen plan', () => {
    open();
    type('Amount invested', '1000');
    press('Work out units');
    press('Save');
    expect(createPurchase.mock.lastCall![0]).toMatchObject({ planType: 'DIRECT', units: 40 });

    open();
    type('Plan', 'REGULAR');
    type('Amount invested', '1000');
    press('Work out units');
    press('Save');
    expect(createPurchase.mock.lastCall![0]).toMatchObject({ planType: 'REGULAR', units: 50 });
  });

  it('says what is wrong and saves nothing', () => {
    open();
    press('Save');
    expect(element.textContent).toContain('Enter the amount you invested');
    type('Amount invested', '100');
    type('Units allotted', 'ten');
    press('Save');
    expect(element.textContent).toContain('Units must be a number above 0');
    type('Units allotted', '');
    type('Date of purchase', '2999-01-01');
    press('Save');
    expect(element.textContent).toContain('today or earlier');
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it('changes a purchase, also when the NAV cannot be loaded, and stays open when saving fails', () => {
    getFund.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    updatePurchase.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    open({
      id: 8,
      userId: 1,
      schemeCode: '100001',
      fundName: 'Sample Fund',
      planType: 'REGULAR',
      purchaseDate: '2026-01-05',
      amount: 5000,
      units: 12.5,
    });
    expect(element.textContent).toContain('NAV could not be loaded');
    type('Amount invested', '6000');
    press('Save');

    expect(updatePurchase).toHaveBeenCalledWith(8, { planType: 'REGULAR', purchaseDate: '2026-01-05', amount: 6000, units: 12.5 });
    expect(element.querySelector('[role=alert]')).not.toBeNull();
    expect(saved).not.toHaveBeenCalled();
  });
});
