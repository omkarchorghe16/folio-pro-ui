/** Puts the value of the stock, ETF and mutual fund holdings in place of the typed amounts of those asset types. */
import { PortfolioAssetSummary, PortfolioEntriesSummary, PortfolioTotals } from '../../core/portfolio/portfolio-entries.models';
import { StockHoldingAssetType } from '../../core/portfolio/stock-holdings.models';
import { HoldingRow, HoldingTotals, totalHoldings } from './holding-calculations';

export type HeldAssetType = 'STOCKS' | 'ETFS' | 'MUTUAL_FUNDS';

export interface Amount {
  investedAmount: number;
  currentValue: number;
}

/** Where one of these asset types gets its amounts, and both choices so that they can be shown side by side. */
export interface ValueSource {
  source: 'holdings' | 'manual';
  /** Null while no holding has both a quantity and a price. */
  holdings: Amount | null;
  manual: Amount | null;
  /** Holdings left out of the holdings amount, for want of a quantity or a price. */
  leftOut: number;
}

/** The mutual funds of the India portfolio, from their purchases and sales. */
export interface HeldFunds {
  /** True until the funds that are held, and their value, are known. */
  pending: boolean;
  failed: boolean;
  /** Units that were sold may still be counted. */
  salesFailed: boolean;
  /** Funds held now. */
  count: number;
  hasSales: boolean;
  /** Null while no fund has a value. All zero when everything is sold. */
  amount: Amount | null;
  /** Funds of which some or all units have no value. */
  leftOut: number;
}

export type ValueSources = Partial<Record<HeldAssetType, ValueSource>>;

export interface Valuation {
  summary: PortfolioEntriesSummary;
  /** Only for asset types with holdings. */
  sources: ValueSources;
}

const FROM_STOCK_HOLDINGS: { code: HeldAssetType; name: string; holdingType: StockHoldingAssetType }[] = [
  { code: 'STOCKS', name: 'Stocks', holdingType: 'STOCK' },
  { code: 'ETFS', name: 'ETFs', holdingType: 'ETF' },
];

/**
 * The holdings are used unless the user chose the typed amount. The typed amount also stands in while the holdings
 * have no value. Totals, allocation and profit are worked out again when anything was replaced.
 */
export function applyHoldings(
  summary: PortfolioEntriesSummary,
  rows: readonly HoldingRow[],
  manualTypes: ReadonlySet<string>,
  funds?: HeldFunds,
): Valuation {
  const sources: ValueSources = {};
  const added: PortfolioAssetSummary[] = [];
  let assets = summary.assets;
  let replaced = false;
  for (const { code, name, holdings, leftOut } of [...fromStocks(rows), ...fromFunds(summary, funds)]) {
    const typed = assets.find((asset) => asset.assetType === code);
    const manual = typed ? { investedAmount: typed.investedAmount, currentValue: typed.currentValue } : null;
    const useHoldings = !!holdings && !(manualTypes.has(code) && manual);
    sources[code] = {
      source: useHoldings ? 'holdings' : 'manual',
      holdings,
      manual,
      leftOut,
    };
    if (!useHoldings) {
      continue;
    }
    replaced = true;
    // Its typed sub asset types do not add up to the holdings' value, so they are not listed.
    const asset = toAsset(code, typed?.name ?? name, holdings);
    if (typed) {
      assets = assets.map((other) => (other.assetType === code ? asset : other));
    } else {
      added.push(asset);
    }
  }
  return { sources, summary: replaced ? recalculate(summary, [...added, ...assets]) : summary };
}

interface HeldValue {
  code: HeldAssetType;
  name: string;
  holdings: Amount | null;
  leftOut: number;
}

function fromStocks(rows: readonly HoldingRow[]): HeldValue[] {
  return FROM_STOCK_HOLDINGS.flatMap(({ code, name, holdingType }) => {
    const held = rows.filter((row) => row.holding.assetType === holdingType);
    const totals: HoldingTotals | null = held.length ? totalHoldings(held) : null;
    const holdings = totals && toAmount(totals.invested, totals.currentValue);
    return held.length ? [{ code, name, holdings, leftOut: held.length - (totals?.valuedCount ?? 0) }] : [];
  });
}

/** With everything sold, a typed amount is out of date and becomes zero; without one there is nothing to show. */
function fromFunds({ assets }: PortfolioEntriesSummary, funds?: HeldFunds): HeldValue[] {
  const isTyped = assets.some(({ assetType }) => assetType === 'MUTUAL_FUNDS');
  if (!funds || !(funds.count || (funds.hasSales && isTyped))) {
    return [];
  }
  const { amount, leftOut } = funds;
  return [
    { code: 'MUTUAL_FUNDS', name: 'Mutual funds', holdings: amount && toAmount(amount.investedAmount, amount.currentValue), leftOut },
  ];
}

function toAmount(invested: number, currentValue: number): Amount {
  return { investedAmount: cents(invested), currentValue: cents(currentValue) };
}

function toAsset(assetType: string, name: string, amount: Amount): PortfolioAssetSummary {
  const profit = cents(amount.currentValue - amount.investedAmount);
  return { assetType, name, ...amount, profit, profitPercent: percentOf(profit, amount.investedAmount), subAssets: [] };
}

function recalculate(summary: PortfolioEntriesSummary, assets: PortfolioAssetSummary[]): PortfolioEntriesSummary {
  const investedAmount = cents(assets.reduce((sum, asset) => sum + asset.investedAmount, 0));
  const currentValue = cents(assets.reduce((sum, asset) => sum + asset.currentValue, 0));
  const profit = cents(currentValue - investedAmount);
  const totals: PortfolioTotals = {
    investedAmount,
    currentValue,
    profit,
    profitPercent: percentOf(profit, investedAmount),
    // Earlier months hold typed amounts only, so a change against them would not mean anything.
    monthlyReturnPercent: null,
  };
  return {
    ...summary,
    totals,
    assets: assets.map((asset) => ({ ...asset, allocationPercent: percentOf(asset.currentValue, currentValue) })),
  };
}

function cents(value: number): number {
  return Math.round(value * 100) / 100;
}

function percentOf(part: number, whole: number): number | null {
  return whole === 0 ? null : cents((part / whole) * 100);
}
