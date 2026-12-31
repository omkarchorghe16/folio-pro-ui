/** What each stock or ETF sale earned, and whether selling was good by what the shares would be worth now. */
import { HoldingPrice } from '../../../core/portfolio/stock-holdings.models';
import { StockSale } from '../../../core/portfolio/stock-sales.models';
import { profitOf } from '../mutual-funds/fund-calculations';
import { SaleReview, reviewWorth } from '../mutual-funds/fund-sale-review';
import { monthsBetween, yearlyReturn } from '../mutual-funds/fund-yearly-return';

export interface SoldStock {
  sale: StockSale;
  /** What the sold shares had cost. */
  cost: number;
  profit: number | null;
  profitPercent: number | null;
  /** Whole months from the day they were bought; null when the person did not give it. */
  heldMonths: number | null;
  /** Percent per year; null when held for less than a year, or when the day is not known. */
  yearlyReturn: number | null;
  review: SaleReview;
}

export interface SoldTotals {
  cost: number;
  received: number;
  profit: number | null;
  profitPercent: number | null;
  /** Of the sales that can be compared with a later price. */
  review: SaleReview;
  followed: number;
}

const NO_REVIEW = { worth: null, navDate: null, change: null, changePercent: null };

/** today: yyyy-MM-dd, the day of the prices. */
export function toSoldStock(sale: StockSale, price: HoldingPrice | undefined, today: string): SoldStock {
  const cost = sale.quantity * sale.averageCost;
  const { boughtDate, saleDate, amount } = sale;
  return {
    sale,
    cost,
    ...profitOf(amount, cost),
    heldMonths: boughtDate ? monthsBetween(boughtDate, saleDate) : null,
    yearlyReturn: boughtDate && cost ? yearlyReturn([{ date: boughtDate, amount: cost }], amount, saleDate) : null,
    review: reviewOf(sale, price?.price ?? null, today),
  };
}

function reviewOf({ quantity, amount, saleDate }: StockSale, price: number | null, today: string): SaleReview {
  if (saleDate >= today) {
    return { verdict: 'new', ...NO_REVIEW };
  }
  return price === null ? { verdict: 'unknown', ...NO_REVIEW } : reviewWorth(quantity * price, amount, today);
}

export function totalSold(sold: readonly SoldStock[], today: string): SoldTotals {
  const cost = sum(sold, (one) => one.cost);
  const received = sum(sold, ({ sale }) => sale.amount);
  const followed = sold.filter(({ review }) => review.worth !== null);
  return {
    cost,
    received,
    ...profitOf(received, cost),
    review: followed.length
      ? reviewWorth(
          sum(followed, ({ review }) => review.worth ?? 0),
          sum(followed, ({ sale }) => sale.amount),
          today,
        )
      : { verdict: 'unknown', ...NO_REVIEW },
    followed: followed.length,
  };
}

function sum<T>(items: readonly T[], valueOf: (item: T) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
