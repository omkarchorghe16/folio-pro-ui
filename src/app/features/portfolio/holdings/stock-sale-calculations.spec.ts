import { HoldingPrice } from '../../../core/portfolio/stock-holdings.models';
import { StockSale } from '../../../core/portfolio/stock-sales.models';
import { toSoldStock, totalSold } from './stock-sale-calculations';

const TODAY = '2026-12-31';
const sale = (change: Partial<StockSale> = {}): StockSale => ({
  id: 1,
  userId: 1,
  country: 'US',
  symbol: 'TEST',
  name: 'Test',
  assetType: 'STOCK',
  saleDate: '2026-06-30',
  quantity: 10,
  averageCost: 100,
  amount: 1500,
  ...change,
});
const price = (value: number): HoldingPrice => ({ symbol: 'TEST', price: value, dayChangePercent: null, asOf: null });

describe('stock sales', () => {
  it('works out the cost, the profit and what the shares would be worth now', () => {
    const sold = toSoldStock(sale(), price(120), TODAY);

    expect(sold).toMatchObject({ cost: 1000, profit: 500, profitPercent: 50, heldMonths: null, yearlyReturn: null });
    expect(sold.review).toMatchObject({ verdict: 'good', worth: 1200, change: -300, changePercent: -20 });
    expect(toSoldStock(sale(), price(200), TODAY).review.verdict).toBe('early');
    expect(toSoldStock(sale(), price(151), TODAY).review.verdict).toBe('same');
  });

  it('shows a yearly return only with the day of purchase, from one year on', () => {
    expect(toSoldStock(sale({ boughtDate: '2024-06-30' }), undefined, TODAY)).toMatchObject({ heldMonths: 24 });
    expect(toSoldStock(sale({ boughtDate: '2024-06-30' }), undefined, TODAY).yearlyReturn).toBeCloseTo(22.47, 1);
    expect(toSoldStock(sale({ boughtDate: '2026-01-30' }), undefined, TODAY).yearlyReturn).toBeNull();
  });

  it('says so when it is too soon or the price is not known, and has no percent for free shares', () => {
    expect(toSoldStock(sale({ saleDate: TODAY }), price(1), TODAY).review.verdict).toBe('new');
    expect(toSoldStock(sale(), undefined, TODAY).review.verdict).toBe('unknown');
    expect(toSoldStock(sale({ averageCost: 0 }), undefined, TODAY).profitPercent).toBeNull();
  });

  it('adds the sales up and compares only those with a price', () => {
    const totals = totalSold([toSoldStock(sale(), price(120), TODAY), toSoldStock(sale({ amount: 500 }), undefined, TODAY)], TODAY);

    expect(totals).toMatchObject({ cost: 2000, received: 2000, profit: 0, followed: 1 });
    expect(totals.review).toMatchObject({ worth: 1200, changePercent: -20 });
  });
});
