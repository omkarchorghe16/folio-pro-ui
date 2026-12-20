import { describe, expect, it } from 'vitest';
import { toDonutSlices, toGrowthBars, toMarketSizeBars } from './sector-charts';

describe('sector charts', () => {
  it('sizes market bars against the largest year', () => {
    const bars = toMarketSizeBars([
      { year: 2025, value: 50, forecast: false },
      { year: 2027, value: 200, forecast: true },
    ]);

    expect(bars.map((bar) => bar.size)).toEqual([25, 100]);
    expect(bars[1].forecast).toBe(true);
  });

  it('orders growth bars and leaves out industries without a figure', () => {
    const bars = toGrowthBars([
      { name: 'Shrinking', description: null, growthPercent: -10, outlook: 'NEGATIVE' },
      { name: 'Unknown', description: null, growthPercent: null, outlook: 'NEUTRAL' },
      { name: 'Growing', description: null, growthPercent: 5, outlook: 'POSITIVE' },
    ]);

    expect(bars).toEqual([
      { label: 'Growing', value: 5, size: 50 },
      { label: 'Shrinking', value: -10, size: 100 },
    ]);
  });

  it('folds the segments beyond the eight colors into Other', () => {
    const slices = toDonutSlices(Array.from({ length: 10 }, (_, index) => ({ name: `S${index}`, sharePercent: 10 })));

    expect(slices).toHaveLength(8);
    expect(slices[7]).toMatchObject({ name: 'Other', sharePercent: 30 });
    expect(new Set(slices.map((slice) => slice.color)).size).toBe(8);
  });

  it('fills the circle in proportion to the shares', () => {
    const slices = toDonutSlices([
      { name: 'A', sharePercent: 30 },
      { name: 'B', sharePercent: 10 },
      { name: 'C', sharePercent: 0 },
    ]);

    expect(slices.map((slice) => slice.dash)).toEqual(['75 25', '25 75']);
    expect(slices.map((slice) => slice.offset)).toEqual([25, -50]);
  });
});
