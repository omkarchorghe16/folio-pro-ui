import { MfPurchase, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { MfEntry, toEntry } from '../../mutual-funds/mf-entry';
import { toPositions } from './fund-calculations';
import { applySales, availableUnits, totalSales } from './fund-sales';
import { soldReturnText } from './fund-yearly-text';

const TODAY = '2026-12-24';
const bought = (id: number, purchaseDate: string | null, amount: number, units: number | null, more: Partial<MfPurchase> = {}): MfEntry =>
  toEntry({ id, userId: 1, schemeCode: '1', fundName: 'Sample', planType: 'DIRECT', purchaseDate, amount, units, ...more }, null, TODAY);
const sale = (id: number, saleDate: string, units: number, amount: number, more: Partial<MfSale> = {}): MfSale => ({
  id,
  userId: 1,
  schemeCode: '1',
  fundName: 'Sample',
  planType: 'DIRECT',
  saleDate,
  units,
  amount,
  ...more,
});
const first = bought(1, '2024-01-10', 1000, 100);
const second = bought(2, '2025-06-10', 3000, 100);

describe('mutual fund sales', () => {
  it('takes the oldest units first and leaves the rest held', () => {
    const { held, sold } = applySales([second, first], [sale(1, '2026-01-10', 150, 4500)], TODAY);

    // All of the first purchase and half of the second.
    expect(sold[0]).toMatchObject({ cost: 2500, profit: 2000, profitPercent: 80, boughtFrom: '2024-01-10', boughtUntil: '2025-06-10' });
    expect(held.map(({ purchase, invested, units, soldUnits }) => [purchase.id, invested, units, soldUnits])).toEqual([[2, 1500, 50, 50]]);
    expect(toPositions(held, new Map())[0]).toMatchObject({ invested: 1500, units: 50 });
  });

  it('goes through several sales by date, whatever their order', () => {
    const { sold, held } = applySales([first, second], [sale(1, '2026-02-10', 100, 5000), sale(2, '2025-01-10', 100, 1100)], TODAY);

    expect(sold.map(({ sale: { id }, cost, profit }) => [id, cost, profit])).toEqual([
      [1, 3000, 2000],
      [2, 1000, 100],
    ]);
    expect(sold[1].yearlyReturn).toBeCloseTo(9.97, 1);
    expect(sold[0].yearlyReturn).toBeNull();
    // Bought on 10 Jun 2025 and sold eight months later.
    expect(sold.map(soldReturnText)).toEqual(['+66.67%', '+9.97%']);
    expect(sold.map(({ heldMonths }) => heldMonths)).toEqual([8, 12]);
    expect(held).toEqual([]);
  });

  it('does not use units bought after the sale, of the other plan or of another fund', () => {
    const entries = [
      second,
      bought(3, '2024-01-10', 500, 50, { planType: 'REGULAR' }),
      bought(4, '2024-01-10', 500, 50, { schemeCode: '2' }),
    ];
    const { sold, held } = applySales(entries, [sale(1, '2025-01-10', 10, 100)], TODAY);

    expect(sold[0]).toMatchObject({ cost: null, profit: null, yearlyReturn: null, boughtFrom: null });
    expect(held).toEqual(entries);
  });

  it('has no dates, but a cost, when a purchase has no date', () => {
    const { sold } = applySales([second, bought(3, null, 500, 50)], [sale(1, '2026-01-10', 50, 900)], TODAY);

    expect(sold[0]).toMatchObject({ cost: 500, profit: 400, boughtFrom: null, yearlyReturn: null });
  });

  it('keeps a running SIP and money whose units are not known, also when every known unit is sold', () => {
    const sip = bought(5, '2026-12-01', 1000, 100, { investmentType: 'SIP', sipAmount: 1000, totalsDate: TODAY });
    const withoutUnits = bought(6, '2024-01-10', 700, null);
    const { held } = applySales([sip, first, withoutUnits], [sale(1, TODAY, 200, 3000)], TODAY);

    expect(held.map(({ purchase, invested, units }) => [purchase.id, invested, units])).toEqual([
      [5, 0, 0],
      [6, 700, null],
    ]);
  });

  it('ignores the last fractions of a unit', () => {
    const { held, sold } = applySales([bought(1, '2024-01-10', 1000, 100.0004)], [sale(1, TODAY, 100, 1200)], TODAY);

    expect(held).toEqual([]);
    expect(applySales([first], [sale(1, TODAY, 100.0004, 1200)], TODAY).sold[0].cost).toBe(1000);
    expect(sold[0].cost).toBeCloseTo(1000, 1);
  });

  it('knows how many units can be sold on a day, without taking those of a later sale', () => {
    const later = sale(1, '2026-01-10', 150, 4500);

    expect(availableUnits([first, second], [], '1-DIRECT', '2023-01-10')).toBe(0);
    expect(availableUnits([first, second], [], '1-DIRECT', '2024-06-10')).toBe(100);
    expect(availableUnits([first, second], [later], '1-DIRECT', '2024-06-10')).toBe(50);
    expect(availableUnits([first, second], [later], '1-DIRECT', TODAY)).toBe(50);
    expect(availableUnits([first, second], [], '1-REGULAR', TODAY)).toBe(0);
  });

  it('adds up the sales whose cost is known', () => {
    const { sold } = applySales([first], [sale(1, '2026-01-10', 100, 1500), sale(2, '2026-02-10', 5, 80)], TODAY);

    expect(totalSales(sold)).toEqual({ sales: 2, cost: 1000, received: 1500, profit: 500, profitPercent: 50, withoutCost: 80 });
    expect(totalSales([])).toMatchObject({ sales: 0, cost: null, received: null, profit: null });
  });
});
