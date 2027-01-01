/** What a plan comes to at the end of one year: the money paid in and what it is worth. */
export interface YearEnd {
  year: number;
  paidIn: number;
  value: number;
}

export interface Plan {
  /** Paid in once, at the start. */
  once: number;
  /** Paid in at the start of every month. */
  monthly: number;
  /** How much more is paid in each year than in the year before, in percent. */
  yearlyStepUp: number;
  /** The assumed return in percent a year. */
  yearlyReturn: number;
  years: number;
}

const MONTHS = 12;

/** The rate that, twelve times over, gives exactly the yearly return. */
function monthlyFactor(yearlyReturn: number): number {
  return (1 + yearlyReturn / 100) ** (1 / MONTHS);
}

/** The plan year by year; the last entry is its result. */
export function growth(plan: Plan): YearEnd[] {
  const factor = monthlyFactor(plan.yearlyReturn);
  const ends: YearEnd[] = [];
  let paidIn = plan.once;
  let value = plan.once;
  let monthly = plan.monthly;
  for (let year = 1; year <= plan.years; year++) {
    for (let month = 0; month < MONTHS; month++) {
      paidIn += monthly;
      value = (value + monthly) * factor;
    }
    ends.push({ year, paidIn, value });
    monthly *= 1 + plan.yearlyStepUp / 100;
  }
  return ends;
}

/** What must be paid in each month to reach the target with what is already saved; 0 when the savings get there alone. */
export function monthlyFor(target: number, saved: number, yearlyReturn: number, years: number): number {
  const plan = { yearlyStepUp: 0, yearlyReturn, years };
  const fromSavings = growth({ ...plan, once: saved, monthly: 0 }).at(-1)!.value;
  const perUnit = growth({ ...plan, once: 0, monthly: 1 }).at(-1)!.value;
  return Math.max(0, (target - fromSavings) / perUnit);
}
