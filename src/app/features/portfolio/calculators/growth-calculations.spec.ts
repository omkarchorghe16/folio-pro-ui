import { growth, monthlyFor } from './growth-calculations';

const plan = { once: 0, monthly: 0, yearlyStepUp: 0, yearlyReturn: 12, years: 10 };

describe('growth', () => {
  it('compounds a one-time amount by exactly the yearly return', () => {
    const ends = growth({ ...plan, once: 1000, years: 2 });
    expect(ends.map(({ value }) => Math.round(value))).toEqual([1120, 1254]);
    expect(ends[1].paidIn).toBe(1000);
  });

  it('only adds up what is paid in when there is no return', () => {
    expect(growth({ ...plan, monthly: 100, yearlyReturn: 0, years: 3 }).at(-1)).toEqual({ year: 3, paidIn: 3600, value: 3600 });
  });

  it('pays in more each year with a step-up', () => {
    const ends = growth({ ...plan, monthly: 100, yearlyReturn: 0, yearlyStepUp: 10, years: 2 });
    expect(ends[0].paidIn).toBeCloseTo(1200);
    expect(ends[1].paidIn).toBeCloseTo(1200 + 1320);
  });

  it('grows monthly payments from the start of each month', () => {
    // One year at 12%: the sum of 1.12^(k/12) for k = 1 to 12.
    const expected = Array.from({ length: 12 }, (_, index) => 1.12 ** ((index + 1) / 12)).reduce((sum, value) => sum + value, 0);
    expect(growth({ ...plan, monthly: 1, years: 1 })[0].value).toBeCloseTo(expected, 8);
  });
});

describe('monthlyFor', () => {
  it('gives the amount that reaches the target, with what is saved already', () => {
    const monthly = monthlyFor(100_000, 5000, 8, 10);
    expect(growth({ ...plan, once: 5000, monthly, yearlyReturn: 8 }).at(-1)!.value).toBeCloseTo(100_000, 4);
  });

  it('is nothing when the savings reach the target alone', () => {
    expect(monthlyFor(1000, 2000, 5, 3)).toBe(0);
  });
});
