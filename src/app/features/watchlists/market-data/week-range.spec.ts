import { weekRange } from './week-range';

const item = (price: number | undefined, low?: string | number, high?: string | number) => ({
  symbol: 'X',
  name: 'X',
  price,
  metrics: { week52Low: low, week52High: high },
});

describe('weekRange', () => {
  it('places the price between the low and the high', () => {
    expect(weekRange(item(150, '100.00', '200'))?.percent).toBe(50);
    expect(weekRange(item(120, 100, 200))?.description).toContain('20% of the way');
  });

  it('holds a price outside the range at the nearest end', () => {
    expect(weekRange(item(250, 100, 200))?.percent).toBe(100);
    expect(weekRange(item(50, 100, 200))?.percent).toBe(0);
  });

  it('is empty when a value is missing or the range has no width', () => {
    expect(weekRange(item(150, undefined, 200))).toBeNull();
    expect(weekRange(item(undefined, 100, 200))).toBeNull();
    expect(weekRange(item(150, 100, 100))).toBeNull();
    expect(weekRange(item(150, 'n/a', 200))).toBeNull();
  });
});
