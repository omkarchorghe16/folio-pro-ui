import { WatchlistItem } from '../../core/models/wealth.models';
import { applyFmpProfile, parseFmpProfiles, usSymbols, withFinnhubData } from './us-market-data';

const item: WatchlistItem = { symbol: 'AAPL', name: 'AAPL' };

describe('US market data', () => {
  it('lists each US symbol once and leaves out India tickers', () => {
    expect(usSymbols([item, { symbol: ' aapl ', name: '' }, { symbol: 'TCS.NS', name: '' }])).toEqual(['AAPL']);
  });

  it('rejects a response that is not a list of profiles', () => {
    expect(() => parseFmpProfiles({})).toThrow();
    expect(() => parseFmpProfiles([{ price: 1 }])).toThrow();
  });

  it('puts Finnhub prices and ratios over FMP and only fills an empty market cap', () => {
    const fmp = applyFmpProfile(item, { symbol: 'AAPL', companyName: 'Apple Inc.', price: 300, marketCap: 10 });

    const merged = withFinnhubData(fmp, { symbol: 'AAPL', price: 310, peRatio: 40, marketCap: 99 });

    expect(merged.name).toBe('Apple Inc.');
    expect(merged.price).toBe(310);
    expect(merged.metrics?.['peRatio']).toBe(40);
    expect(merged.metrics?.['marketCap']).toBe(10);
    expect(merged.metrics?.['priceSource']).toBe('Finnhub');
  });

  it('leaves a row unchanged without Finnhub data', () => {
    expect(withFinnhubData(item, undefined)).toBe(item);
  });
});
