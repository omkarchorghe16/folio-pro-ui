import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistItem } from '../../../core/portfolio/wealth.models';
import { IndiaMarketRow } from '../../../core/market/india-market.service';
import { applyIndiaMarketRow, indiaMarketErrorMessage, indiaSymbols } from './india-market-data';

const item: WatchlistItem = { symbol: 'RELIANCE', name: 'My saved name' };
const value = <T>(entry: T, source: string, asOf = '2026-11-29T07:00:00Z') => ({ value: entry, source, asOf });

describe('India market data', () => {
  it('lists each bare NSE symbol once', () => {
    expect(indiaSymbols([item, { symbol: 'reliance.ns', name: '' }])).toEqual(['RELIANCE']);
  });

  it('fills the row and company columns and names the sources of the fundamentals', () => {
    const row: IndiaMarketRow = {
      symbol: 'RELIANCE',
      price: value(1320, 'Upstox'),
      changePercentage: value(1.5, 'Upstox'),
      peRatio: value(19.5, 'Upstox'),
      roce: value(10, 'Tapetide', '2026-11-21T07:00:00Z'),
      companyName: value('Reliance Industries', 'Tapetide', '2026-11-21T07:00:00Z'),
      company: value({ nseSymbol: 'RELIANCE', fnoListed: true, marketCap: 5 }, 'Tapetide', '2026-11-21T07:00:00Z'),
    };

    const result = applyIndiaMarketRow(item, row);

    expect(result.name).toBe('Reliance Industries');
    expect(result.price).toBe(1320);
    expect(result.metrics?.['fnoListed']).toBe('Yes');
    expect(result.metrics?.['marketCap']).toBe(5);
    expect(result.metrics?.['currency']).toBe('INR');
    expect(result.metrics?.['priceSource']).toBe('Upstox');
    // Only the newest day, in words, with no source names after it.
    expect(result.metrics?.['fundamentalsAsOf']).toBe('29 November 2026');
  });

  it('shows the NSE figures of a stock without a company profile', () => {
    const nse = (figure: number) => value(figure, 'NSE', '2026-12-24T10:00:00Z');
    const row: IndiaMarketRow = {
      symbol: 'TAC',
      marketCap: nse(6_144_171_216),
      week52High: nse(786),
      week52Low: nse(233.7),
      peRatio: nse(21.59),
    };

    const metrics = applyIndiaMarketRow({ symbol: 'TAC', name: 'TAC Infosec' }, row).metrics;

    expect(metrics).toMatchObject({ marketCap: 6_144_171_216, week52High: 786, week52Low: 233.7, peRatio: 21.59 });
    expect(metrics?.['fundamentalsAsOf']).toBe('24 December 2026');
  });

  it('keeps the saved name when only Upstox has one', () => {
    const row: IndiaMarketRow = { symbol: 'RELIANCE', companyName: value('RELIANCE INDUSTRIES LTD', 'Upstox') };

    expect(applyIndiaMarketRow(item, row).name).toBe('My saved name');
    expect(applyIndiaMarketRow({ symbol: 'RELIANCE', name: 'RELIANCE' }, row).name).toBe('RELIANCE INDUSTRIES LTD');
  });

  it('says when the service cannot be reached', () => {
    expect(indiaMarketErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('not reachable');
  });
});
