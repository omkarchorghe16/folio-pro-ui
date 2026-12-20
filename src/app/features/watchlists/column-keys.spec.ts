import { columnKeysFromResponse, DEFAULT_COLUMN_KEYS, validColumnKeys } from './column-keys';

describe('column keys', () => {
  it('has default columns that are all known', () => {
    expect(validColumnKeys(DEFAULT_COLUMN_KEYS)).toEqual(DEFAULT_COLUMN_KEYS);
  });

  it('drops unknown keys and repeats, keeping the order', () => {
    expect(validColumnKeys(['price', 'nope', 'symbol', 'price'])).toEqual(['price', 'symbol']);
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
