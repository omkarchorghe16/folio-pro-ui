import { FileHolding } from '../../../core/portfolio/holdings-file.service';
import { StockHoldingAssetType, StockHoldingRequest } from '../../../core/portfolio/stock-holdings.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { parseDecimal } from '../../dashboard/dashboard-format';

const MAX_INTEGER_DIGITS = 12;
const QUANTITY_DECIMALS = 8;
const COST_DECIMALS = 6;
/** What folio-portfolio-api accepts. */
const SYMBOL: Record<WatchlistMarket, RegExp> = { US: /^[A-Z0-9][A-Z0-9.-]{0,19}$/, India: /^[A-Z0-9][A-Z0-9&._-]{0,19}$/ };

/** One holding of the file as the person checks and edits it; the numbers are what stands in the boxes. */
export interface ImportRow {
  id: number;
  symbol: string;
  name: string;
  assetType: StockHoldingAssetType;
  quantity: string;
  averageCost: string;
  /** False while the symbol is one that the AI read and our list does not have. */
  listed: boolean;
}

export interface RowRemark {
  text: string;
  /** The list cannot be saved before this is corrected. */
  blocks: boolean;
}

export function toImportRow(id: number, holding: FileHolding): ImportRow {
  return {
    id,
    symbol: holding.symbol,
    name: holding.name,
    assetType: holding.assetType,
    quantity: decimalText(holding.quantity, QUANTITY_DECIMALS),
    averageCost: decimalText(holding.averageCost, COST_DECIMALS),
    listed: holding.listed,
  };
}

export function emptyRow(id: number): ImportRow {
  return { id, symbol: '', name: '', assetType: 'STOCK', quantity: '', averageCost: '', listed: true };
}

/** What is wrong or missing in a row; null when it is complete. */
export function remarkOn(row: ImportRow, rows: readonly ImportRow[], market: WatchlistMarket): RowRemark | null {
  const symbol = symbolOf(row);
  if (!symbol) {
    return { text: 'Enter the symbol', blocks: true };
  }
  if (!SYMBOL[market].test(symbol)) {
    return { text: 'This is not a symbol', blocks: true };
  }
  if (rows.some((other) => other.id !== row.id && symbolOf(other) === symbol)) {
    return { text: 'Twice in the list: keep one', blocks: true };
  }
  if (row.quantity.trim() && !quantityOf(row)) {
    return { text: 'Enter the quantity as a number above 0', blocks: true };
  }
  if (costOf(row) === null) {
    return { text: 'Enter the average cost of one share', blocks: true };
  }
  if (!row.listed) {
    return { text: 'Not in our symbol list: check it', blocks: false };
  }
  return row.quantity.trim() ? null : { text: 'Without a quantity it has no value', blocks: false };
}

export function toRequests(rows: readonly ImportRow[]): StockHoldingRequest[] {
  return rows.map((row) => ({
    symbol: symbolOf(row),
    name: row.name.trim() || symbolOf(row),
    assetType: row.assetType,
    quantity: quantityOf(row),
    averageCost: costOf(row) ?? 0,
    sector: null,
  }));
}

/** What was paid for all rows that have both numbers, to compare with the broker's total. */
export function investedIn(rows: readonly ImportRow[]): number {
  return rows.reduce((sum, row) => sum + (quantityOf(row) ?? 0) * (costOf(row) ?? 0), 0);
}

export function symbolOf(row: ImportRow): string {
  return row.symbol.trim().toUpperCase();
}

/** Null for nothing, zero or no number. */
function quantityOf(row: ImportRow): number | null {
  return parseDecimal(row.quantity, MAX_INTEGER_DIGITS, QUANTITY_DECIMALS) || null;
}

function costOf(row: ImportRow): number | null {
  return parseDecimal(row.averageCost, MAX_INTEGER_DIGITS, COST_DECIMALS);
}

/** Without an exponent, which a very small number would have, and without zeros at the end. */
function decimalText(value: number | null | undefined, decimals: number): string {
  return value === null || value === undefined ? '' : value.toFixed(decimals).replace(/\.?0+$/, '');
}
