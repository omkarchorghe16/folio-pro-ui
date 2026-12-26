import { columnKeysFromResponse, DEFAULT_COLUMN_KEYS, validColumnKeys } from './column-keys';

describe('column keys', () => {
  it('has default columns that are all known', () => {
    expect(validColumnKeys(DEFAULT_COLUMN_KEYS)).toEqual(DEFAULT_COLUMN_KEYS);
  });

  it('drops unknown keys and repeats, keeping the order', () => {
    expect(validColumnKeys(['price', 'nope', 'symbol', 'price'])).toEqual(['price', 'symbol']);
  });

  it('shows a saved 52-week high and low as one range column, in the place of the first', () => {
    expect(validColumnKeys(['price', 'week52High', 'week52Low', 'sector'])).toEqual(['price', 'week52Range', 'sector']);
    expect(validColumnKeys(['week52Low', 'price', 'week52Range'])).toEqual(['week52Range', 'price']);
  });

  it('sorts saved columns by displayOrder', () => {
    const response = {
      columns: [
        { columnKey: 'price', displayOrder: 2 },
        { columnKey: 'symbol', displayOrder: 1 },
        { columnKey: 'gone', displayOrder: 0 },
      ],
    } as unknown as Parameters<typeof columnKeysFromResponse>[0];
    expect(columnKeysFromResponse(response)).toEqual(['symbol', 'price']);
  });

  it('gives nothing for a missing or malformed answer', () => {
    expect(columnKeysFromResponse(null)).toEqual([]);
    expect(columnKeysFromResponse({ columns: 'x' } as never)).toEqual([]);
  });
});
