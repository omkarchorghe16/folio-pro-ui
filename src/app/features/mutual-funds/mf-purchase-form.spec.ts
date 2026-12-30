import { FormResult, PurchaseForm, readForm, toForm } from './mf-purchase-form';

const TODAY = '2026-04-10';
const read = (values: Partial<PurchaseForm>, nav: number | null = null): FormResult => {
  const form = { ...toForm(null, 'DIRECT', TODAY), ...values };
  return readForm(form, form.price, TODAY, nav);
};

describe('purchase form', () => {
  it('works out the third of amount, units and average price', () => {
    expect(read({ units: '100', price: '45.5' }).request).toMatchObject({
      amount: 4550,
      units: 100,
      investmentType: null,
      purchaseDate: null,
    });
    expect(read({ amount: '4,550', price: '45.5' }).request).toMatchObject({ amount: 4550, units: 100 });
    expect(read({ amount: '4550', units: '100', price: '45.49' }).request).toMatchObject({ amount: 4550, units: 100 });
    expect(read({ amount: '4550', units: '100', price: '60' }).problem).toContain('₹6,000');
  });

  it('takes the NAV of the day for a lump sum of which only the units are known', () => {
    expect(read({ units: '100', purchaseDate: '2026-01-05' }, 30).request).toMatchObject({ amount: 3000, units: 100 });
    expect(read({ units: '100', purchaseDate: '2026-01-05' }).problem).toContain('Enter the amount invested');
  });

  it('needs the start and the monthly amount of a SIP, or its totals', () => {
    const sip = { investmentType: 'SIP' as const };

    expect(read({ ...sip, purchaseDate: '2026-01-05', sipAmount: '5000' }).request).toMatchObject({
      sipAmount: 5000,
      amount: null,
      totalsDate: null,
      sipEndDate: null,
    });
    expect(read({ ...sip, amount: '9000' }).request).toMatchObject({ amount: 9000, sipAmount: null, totalsDate: TODAY });
    expect(read({ ...sip, sipAmount: '5000' }).problem).toContain('start date and monthly amount');
  });

  it('refuses dates that cannot be and numbers it cannot read', () => {
    const sip = { investmentType: 'SIP' as const, purchaseDate: '2026-01-05', sipAmount: '5000' };

    expect(read({ amount: '100', purchaseDate: '2026-04-11' }).problem).toContain('today or earlier');
    expect(read({ ...sip, isRunning: false }).problem).toContain('last instalment');
    expect(read({ ...sip, isRunning: false, sipEndDate: '2025-12-05' }).problem).toContain('before the SIP start');
    expect(read({ ...sip, amount: '100', totalsDate: '2025-12-05' }).problem).toContain('before the SIP start');
    expect(read({ amount: 'ten' }).problem).toContain('amount must be a number');
    expect(read({ amount: '100', units: '0' }).problem).toContain('Units must be');
    expect(read({ price: '10' }).problem).toContain('enter the units or the amount');
  });
});
