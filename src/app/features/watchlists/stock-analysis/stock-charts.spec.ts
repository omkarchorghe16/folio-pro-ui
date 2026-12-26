import { returnBars, revenueShares, verdictGauges } from './stock-charts';

describe('stock charts', () => {
  it('sizes a return against the largest gain or loss', () => {
    expect(
      returnBars([
        { period: '1M', percent: -5 },
        { period: '1Y', percent: 20 },
        { period: '5Y', percent: null },
      ]).map((bar) => bar.size),
    ).toEqual([25, 100, 0]);
  });

  it('keeps every revenue share by name, also one without a figure', () => {
    expect(
      revenueShares([
        { name: 'Chips', percent: 80 },
        { name: 'Other', percent: null },
      ]),
    ).toEqual([
      { name: 'Chips', sharePercent: 80 },
      { name: 'Other', sharePercent: null },
    ]);
  });

  it('fills a gauge by the level of the verdict', () => {
    const gauges = verdictGauges({
      attractiveness: 'HIGH',
      riskLevel: 'VERY_HIGH',
      valuation: 'CHEAP',
      opportunity: 'MEDIUM',
      researchFurther: [],
      watch: [],
      reasoning: null,
    });

    expect(gauges.map((gauge) => [gauge.filled, gauge.steps.length])).toEqual([
      [3, 3],
      [4, 4],
      [1, 3],
      [2, 3],
    ]);
  });
});
