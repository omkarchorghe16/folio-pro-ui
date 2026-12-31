import { PortfolioEntriesSummary } from '../../core/portfolio/portfolio-entries.models';
import { StockHoldingAssetType } from '../../core/portfolio/stock-holdings.models';
import { toHoldingRow } from './holding-calculations';
import { HeldFunds, applyHoldings } from './portfolio-valuation';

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

  describe('with mutual funds', () => {
    const typed: PortfolioEntriesSummary = {
      ...summary,
      assets: [
        ...summary.assets,
        { assetType: 'MUTUAL_FUNDS', name: 'Funds', investedAmount: 500, currentValue: 600, profit: 100, subAssets: [] },
      ],
    };
    const funds: HeldFunds = {
      pending: false,
      failed: false,
      salesFailed: false,
      count: 2,
      hasSales: false,
      amount: { investedAmount: 700, currentValue: 1000 },
      leftOut: 1,
    };
    const fundsOf = (result: PortfolioEntriesSummary) => result.assets.find(({ assetType }) => assetType === 'MUTUAL_FUNDS');

    it('uses what the funds are worth, and adds the asset type when nothing was typed', () => {
      const { summary: result, sources } = applyHoldings(typed, [], new Set(), funds);

      expect(fundsOf(result)).toMatchObject({ name: 'Funds', investedAmount: 700, currentValue: 1000, profit: 300 });
      expect(result.totals).toMatchObject({ investedAmount: 1000, currentValue: 1400 });
      expect(sources.MUTUAL_FUNDS).toMatchObject({ source: 'holdings', manual: { currentValue: 600 }, leftOut: 1 });
      expect(fundsOf(applyHoldings(summary, [], new Set(), funds).summary)).toMatchObject({ name: 'Mutual funds', currentValue: 1000 });
    });

    it('keeps the typed amount when the user chose it, or when no fund has a value', () => {
      expect(applyHoldings(typed, [], new Set(['MUTUAL_FUNDS']), funds).summary).toBe(typed);
      expect(applyHoldings(typed, [], new Set(), { ...funds, amount: null }).summary).toBe(typed);
    });

    it('is zero when everything is sold, and nothing when no fund was ever saved', () => {
      const empty = { ...funds, count: 0, amount: { investedAmount: 0, currentValue: 0 }, leftOut: 0 };

      expect(fundsOf(applyHoldings(typed, [], new Set(), { ...empty, hasSales: true }).summary)?.currentValue).toBe(0);
      expect(fundsOf(applyHoldings(summary, [], new Set(), { ...empty, hasSales: true }).summary)).toBeUndefined();
      expect(applyHoldings(typed, [], new Set(), empty)).toEqual({ summary: typed, sources: {} });
    });
  });
});
