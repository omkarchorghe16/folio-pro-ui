import { StockHoldingAssetType } from './stock-holdings.models';
import { WatchlistMarket } from './wealth.models';

/** Shares of a stock or ETF that were sold. Amounts are in the market's currency. */
export interface StockSale {
  id: number;
  userId: number;
  country: WatchlistMarket;
  symbol: string;
  name: string;
  assetType: StockHoldingAssetType;
  sector?: string | null;
  /** yyyy-MM-dd */
  saleDate: string;
  /** Missing when the person did not give it: holdings have no purchase date. */
  boughtDate?: string | null;
  quantity: number;
  /** What one of the sold shares had cost. */
  averageCost: number;
  /** Received for all of them. */
  amount: number;
}

/** Replaces all of these values; what was sold cannot change. */
export interface StockSaleChangeRequest {
  saleDate: string;
  boughtDate: string | null;
  quantity: number;
  amount: number;
}

export interface StockSaleRequest extends StockSaleChangeRequest {
  holdingId: number;
}
