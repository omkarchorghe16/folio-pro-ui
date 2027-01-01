import { revenueShares } from './stock-charts';

describe('stock charts', () => {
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
});
