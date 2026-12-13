import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistItem } from '../../../core/portfolio/wealth.models';
import { UsMarketRow } from '../../../core/market/us-market.service';
import { applyUsMarketRow, usMarketErrorMessage, usSymbols } from './us-market-data';

const item: WatchlistItem = { symbol: 'AAPL', name: 'AAPL' };
const value = <T>(entry: T, source = 'Finnhub') => ({ value: entry, source, asOf: '2026-11-29T07:00:00Z' });

describe('US market data', () => {
  it('lists each US symbol once and leaves out India tickers', () => {
    expect(usSymbols([item, { symbol: ' aapl ', name: '' }, { symbol: 'TCS.NS', name: '' }])).toEqual(['AAPL']);
  });

  it('fills the row, company columns, source and description from the merged data', () => {
    const row: UsMarketRow = {
      symbol: 'AAPL',
      price: value(310),
      changePercentage: value(1.5),
      change: value(4.6),
      volume: value(1000, 'FMP'),
      companyName: value('Apple Inc.', 'FMP'),
      description: value('Makes phones.', 'FMP'),
      etf: value(false, 'FMP'),
      company: value({ ceo: 'Example Person', activelyTrading: true, averageVolume: 5 }, 'FMP'),
    };

    const result = applyUsMarketRow(item, row);

    expect(result.name).toBe('Apple Inc.');
    expect(result.price).toBe(310);
    expect(result.change).toBe(1.5);
    expect(result.volume).toBe('1000');
    expect(result.metrics?.['changeAmount']).toBe(4.6);
    expect(result.metrics?.['ceo']).toBe('Example Person');
    expect(result.metrics?.['activelyTrading']).toBe('Yes');
    expect(result.metrics?.['etf']).toBe('No');
    expect(result.metrics?.['priceSource']).toBe('Finnhub');
    expect(result.metrics?.['priceAsOf']).toContain('29 Nov');
    expect(result.profileData?.['description']).toBe('Makes phones.');
  });

  it('drops the day values of an earlier provider and keeps what the row does not mention', () => {
    const shown: WatchlistItem = { ...item, price: 300, metrics: { dayHigh: 320, marketCap: 9 } };

    const result = applyUsMarketRow(shown, { symbol: 'AAPL', price: value(305, 'FMP') });

    expect(result.metrics?.['dayHigh']).toBeUndefined();
    expect(result.metrics?.['marketCap']).toBe(9);
    expect(result.price).toBe(305);
  });

  it('marks an ETF', () => {
    expect(applyUsMarketRow(item, { symbol: 'AAPL', etf: value(true, 'FMP') }).assetType).toBe('ETF');
  });

  it('says when the service cannot be reached', () => {
    expect(usMarketErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('not reachable');
    expect(usMarketErrorMessage(new HttpErrorResponse({ status: 500 }))).toContain('HTTP 500');
  });
});
