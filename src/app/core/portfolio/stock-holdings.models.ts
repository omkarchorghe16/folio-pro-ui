import { Currency } from './portfolio-entries.models';
import { WatchlistMarket } from './wealth.models';

export type StockHoldingAssetType = 'STOCK' | 'ETF';

/** What the user owns; averageCost is per share. Prices come from HoldingPricesService. */
export interface StockHolding {
  id: number;
  userId: number;
  country: WatchlistMarket;
  currency: Currency;
  symbol: string;
  /** India only. */
  exchange?: string | null;
  name: string;
  assetType: StockHoldingAssetType;
  /** Missing when the user does not know it. */
  quantity?: number | null;
  averageCost: number;
  /** Sector name picked by the user. */
  sector?: string | null;
}

/** Replaces all of these values. */
export interface StockHoldingPositionRequest {
  quantity: number | null;
  averageCost: number;
  sector: string | null;
}

/** Shares bought on top of a holding; price is per share. */
export interface StockPurchaseRequest {
  quantity: number;
  price: number;
}

export interface StockHoldingRequest extends StockHoldingPositionRequest {
  symbol: string;
  name: string;
  assetType: StockHoldingAssetType;
}

/** Latest known price of one holding; missing values are null. */
export interface HoldingPrice {
  symbol: string;
  price: number | null;
  dayChangePercent: number | null;
  /** The day, as display text such as "23 Nov 2026". */
  asOf: string | null;
  /** The exact moment in milliseconds, to compare. */
  asOfTime?: number | null;
}
