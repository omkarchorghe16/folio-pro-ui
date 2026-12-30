import { yearlyReturn } from './fund-yearly-return';

describe('yearlyReturn', () => {
  it('is the yearly rate of one purchase', () => {
    expect(yearlyReturn([{ date: '2024-01-01', amount: 1000 }], 1210, '2025-12-31')).toBeCloseTo(10, 6);
    expect(yearlyReturn([{ date: '2025-01-01', amount: 1000 }], 800, '2026-01-01')).toBeCloseTo(-20, 6);
  });

  it('weighs each purchase by its time', () => {
    // 1000 for two years and 1000 for one year at 10%: 1210 + 1100.
    const purchases = [
      { date: '2024-01-01', amount: 1000 },
      { date: '2024-12-31', amount: 1000 },
    ];
    expect(yearlyReturn(purchases, 2310, '2025-12-31')).toBeCloseTo(10, 6);
  });

  it('finds a rate far above 100%', () => {
    expect(yearlyReturn([{ date: '2025-01-01', amount: 100 }], 1100, '2026-01-01')).toBeCloseTo(1000, 4);
  });

  it('is not given in the first year, without a value, or when no rate fits', () => {
    expect(yearlyReturn([{ date: '2025-01-02', amount: 1000 }], 1100, '2026-01-01')).toBeNull();
    expect(yearlyReturn([{ date: '2024-01-01', amount: 1000 }], null, '2026-01-01')).toBeNull();
    expect(yearlyReturn([{ date: '2024-01-01', amount: 1000 }], 1100, null)).toBeNull();
    // Bought today for more than everything is worth.
    const purchases = [
      { date: '2024-01-01', amount: 1000 },
      { date: '2026-01-01', amount: 500 },
    ];
    expect(yearlyReturn(purchases, 400, '2026-01-01')).toBeNull();
  });
});
