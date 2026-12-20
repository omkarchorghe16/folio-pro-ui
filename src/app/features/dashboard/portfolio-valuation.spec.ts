import { PortfolioEntriesSummary } from '../../core/portfolio/portfolio-entries.models';
import { StockHoldingAssetType } from '../../core/portfolio/stock-holdings.models';
import { toHoldingRow } from './holding-calculations';
import { applyHoldings } from './portfolio-valuation';

const summary: PortfolioEntriesSummary = {
  userId: 1,
  country: 'US',
  currency: 'USD',
  history: [],
  totals: { investedAmount: 300, currentValue: 400, profit: 100, profitPercent: 33.33, monthlyReturnPercent: 2 },
  assets: [
    { assetType: 'STOCKS', name: 'Shares', investedAmount: 100, currentValue: 200, profit: 100, subAssets: [] },
    { assetType: 'CASH', name: 'Cash', investedAmount: 200, currentValue: 200, profit: 0, subAssets: [] },
  ],
};

function row(assetType: StockHoldingAssetType, quantity: number | null, price: number | null) {
  const symbol = `${assetType}-${quantity}`;
  return toHoldingRow(
    { id: 1, userId: 1, country: 'US', currency: 'USD', symbol, name: symbol, assetType, quantity, averageCost: 10 },
    price === null ? undefined : { symbol, price, dayChangePercent: null, asOf: null },
  );
}

describe('applyHoldings', () => {
  it('uses the holdings, adds a missing asset type and works out the totals again', () => {
    const { summary: result, sources } = applyHoldings(summary, [row('STOCK', 5, 20), row('ETF', 10, 30)], new Set());

    expect(result.assets.map((asset) => [asset.assetType, asset.name, asset.investedAmount, asset.currentValue])).toEqual([
      ['ETFS', 'ETFs', 100, 300],
      ['STOCKS', 'Shares', 50, 100],
      ['CASH', 'Cash', 200, 200],
    ]);
    expect(result.totals).toMatchObject({ investedAmount: 350, currentValue: 600, profit: 250, monthlyReturnPercent: null });
    expect(result.assets[0].allocationPercent).toBe(50);
    expect(sources.STOCKS).toMatchObject({ source: 'holdings', manual: { currentValue: 200 } });
  });

  it('keeps the typed amount when the user chose it, with the holdings value beside it', () => {
    const { summary: result, sources } = applyHoldings(summary, [row('STOCK', 5, 20)], new Set(['STOCKS']));

    expect(result).toBe(summary);
    expect(sources.STOCKS).toMatchObject({ source: 'manual', holdings: { currentValue: 100 } });
  });

  it('keeps the typed amount while no holding has a price, and counts those left out', () => {
    expect(applyHoldings(summary, [row('STOCK', 5, null)], new Set()).summary).toBe(summary);

    const partly = applyHoldings(summary, [row('STOCK', 5, 20), row('STOCK', null, 20)], new Set());
    expect(partly.sources.STOCKS).toMatchObject({ source: 'holdings', leftOut: 1 });
  });

  it('changes nothing without holdings', () => {
    expect(applyHoldings(summary, [], new Set())).toEqual({ summary, sources: {} });
  });
});
