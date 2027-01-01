import { describe, expect, it } from 'vitest';
import { ImportRow, emptyRow, investedIn, remarkOn, toImportRow, toRequests } from './import-rows';

const row = (change: Partial<ImportRow> = {}): ImportRow => ({
  id: 1,
  symbol: 'CHIP',
  name: 'Chip Maker',
  assetType: 'STOCK',
  quantity: '2',
  averageCost: '50',
  listed: true,
  ...change,
});

describe('import rows', () => {
  it('puts what the file says into the boxes and leaves the rest empty', () => {
    const holding = { symbol: 'CHIP', name: 'Chip Maker', assetType: 'STOCK' as const, listed: true };
    expect(toImportRow(1, { ...holding, quantity: 0.00000012, averageCost: 1500 })).toMatchObject({
      quantity: '0.00000012',
      averageCost: '1500',
    });
    expect(toImportRow(1, { ...holding, quantity: null })).toMatchObject({ quantity: '', averageCost: '' });
  });

  it('says what must be corrected before the list can be saved', () => {
    const remark = (change: Partial<ImportRow>, others: ImportRow[] = []) => remarkOn(row(change), [row(change), ...others], 'US');
    expect(remark({})).toBeNull();
    for (const change of [{ symbol: ' ' }, { symbol: 'NOT ONE' }, { quantity: '0' }, { quantity: 'x' }, { averageCost: '' }]) {
      expect(remark(change)?.blocks, JSON.stringify(change)).toBe(true);
    }
    expect(remark({ symbol: 'chip ' }, [row({ id: 2 })])?.text).toContain('Twice');
    expect(remark({ listed: false })).toMatchObject({ blocks: false });
    expect(remark({ quantity: '' })).toMatchObject({ blocks: false });
  });

  it('allows the symbols of each country', () => {
    expect(remarkOn(row({ symbol: 'M&M' }), [], 'India')).toBeNull();
    expect(remarkOn(row({ symbol: 'M&M' }), [], 'US')?.blocks).toBe(true);
  });

  it('makes the requests and the total', () => {
    const rows = [row({ symbol: ' chip', quantity: '1,000.5' }), { ...emptyRow(2), symbol: 'BANK', averageCost: '0' }];
    expect(toRequests(rows)).toEqual([
      { symbol: 'CHIP', name: 'Chip Maker', assetType: 'STOCK', quantity: 1000.5, averageCost: 50, sector: null },
      { symbol: 'BANK', name: 'BANK', assetType: 'STOCK', quantity: null, averageCost: 0, sector: null },
    ]);
    expect(investedIn(rows)).toBe(50025);
  });
});
