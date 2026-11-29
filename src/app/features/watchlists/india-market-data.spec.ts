import { WatchlistItem } from '../../core/models/wealth.models';
import { mapTapetideProfile, withNewestIndiaPrice, withUpstoxFundamentals } from './india-market-data';

const item: WatchlistItem = { symbol: 'RELIANCE', name: 'RELIANCE' };
const savedAt = '2026-11-20T10:00:00Z';

describe('India market data', () => {
  it('maps a Tapetide profile and converts crore to rupees', () => {
    const row = mapTapetideProfile(item, {
      data: {
        company: { name: 'Reliance Industries' },
        fundamentals: { market_cap: 100, stock_pe: 25 },
        quote: { price: 1300, updated_at: '2026-11-20T09:00:00Z' },
      },
    }, savedAt);

    expect(row.item.name).toBe('Reliance Industries');
    expect(row.item.price).toBe(1300);
    expect(row.item.metrics?.['marketCap']).toBe(1_000_000_000);
    expect(row.priceTime).toBe(Date.parse('2026-11-20T09:00:00Z'));
    expect(row.savedTime).toBe(Date.parse(savedAt));
  });

  it('takes the Upstox price only when it is newer', () => {
    const quote = { symbol: 'RELIANCE', lastPrice: 1320, netChange: 20, quoteTimestamp: '2026-11-21T09:00:00Z' };
    const older = Date.parse('2026-11-22T00:00:00Z');

    expect(withNewestIndiaPrice(item, quote, older)).toBe(item);
    const updated = withNewestIndiaPrice(item, quote, Date.parse(savedAt));
    expect(updated.price).toBe(1320);
    expect(updated.metrics?.['previousClose']).toBe(1300);
    expect(updated.metrics?.['priceSource']).toBe('Upstox');
  });

  it('merges newer Upstox ratios and keeps the other saved values', () => {
    const saved: WatchlistItem = { ...item, metrics: { peRatio: 25, marketCap: 5 } };
    const fundamentals = { symbol: 'RELIANCE', peRatio: 19.5, updatedDate: '2026-11-29T00:00:00Z' };

    const merged = withUpstoxFundamentals(saved, fundamentals, Date.parse(savedAt));

    expect(merged.metrics?.['peRatio']).toBe(19.5);
    expect(merged.metrics?.['marketCap']).toBe(5);
    expect(merged.metrics?.['fundamentalsAsOf']).toContain('Upstox (P/E)');
    expect(merged.metrics?.['fundamentalsAsOf']).toContain('Tapetide');
  });

  it('keeps Tapetide values when they are newer than Upstox', () => {
    const fundamentals = { symbol: 'RELIANCE', peRatio: 19.5, updatedDate: '2026-11-19T00:00:00Z' };

    expect(withUpstoxFundamentals(item, fundamentals, Date.parse(savedAt))).toBe(item);
  });
});
