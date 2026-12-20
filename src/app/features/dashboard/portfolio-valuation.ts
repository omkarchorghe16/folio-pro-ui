/** Puts the value of the stock and ETF holdings in place of the typed Stocks and ETFs amounts. */
import { PortfolioAssetSummary, PortfolioEntriesSummary, PortfolioTotals } from '../../core/portfolio/portfolio-entries.models';
import { StockHoldingAssetType } from '../../core/portfolio/stock-holdings.models';
import { HoldingRow, HoldingTotals, totalHoldings } from './holding-calculations';

export type HeldAssetType = 'STOCKS' | 'ETFS';

export interface Amount {
  investedAmount: number;
  currentValue: number;
}

/** Where one of the two asset types gets its amounts, and both choices so that they can be shown side by side. */
export interface ValueSource {
  source: 'holdings' | 'manual';
  /** Null while no holding has both a quantity and a price. */
  holdings: Amount | null;
  manual: Amount | null;
  /** Holdings left out of the holdings amount, for want of a quantity or a price. */
  leftOut: number;
}

export type ValueSources = Partial<Record<HeldAssetType, ValueSource>>;

export interface Valuation {
  summary: PortfolioEntriesSummary;
  /** Only for asset types with holdings. */
  sources: ValueSources;
}

const HELD: { code: HeldAssetType; name: string; holdingType: StockHoldingAssetType }[] = [
  { code: 'STOCKS', name: 'Stocks', holdingType: 'STOCK' },
  { code: 'ETFS', name: 'ETFs', holdingType: 'ETF' },
];

/**
 * The holdings are used unless the user chose the typed amount. The typed amount also stands in while the holdings
 * have no value. Totals, allocation and profit are worked out again when anything was replaced.
 */
export function applyHoldings(summary: PortfolioEntriesSummary, rows: readonly HoldingRow[], manualTypes: ReadonlySet<string>): Valuation {
  const sources: ValueSources = {};
  const added: PortfolioAssetSummary[] = [];
  let assets = summary.assets;
  let replaced = false;
  for (const { code, name, holdingType } of HELD) {
    const held = rows.filter((row) => row.holding.assetType === holdingType);
    if (!held.length) {
      continue;
    }
    const totals: HoldingTotals | null = totalHoldings(held);
    const holdings = totals && { investedAmount: cents(totals.invested), currentValue: cents(totals.currentValue) };
    const typed = assets.find((asset) => asset.assetType === code);
    const manual = typed ? { investedAmount: typed.investedAmount, currentValue: typed.currentValue } : null;
    const useHoldings = !!holdings && !(manualTypes.has(code) && manual);
    sources[code] = {
      source: useHoldings ? 'holdings' : 'manual',
      holdings,
      manual,
      leftOut: held.length - (totals?.valuedCount ?? 0),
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
