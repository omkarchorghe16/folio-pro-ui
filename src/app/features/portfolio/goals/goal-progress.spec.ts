import { Goal } from '../../../core/portfolio/goals.service';
import { FundPosition } from '../mutual-funds/fund-calculations';
import { GoalAsset, fundAssets, goalProgress, timeLeftText } from './goal-progress';

const TODAY = new Date(2026, 11, 31);
const GOAL: Goal = {
  id: 1,
  country: 'India',
  name: 'House',
  targetAmount: 1000,
  targetDate: '2027-10-15',
  links: [
    { kind: 'HOLDING', reference: 'CHIP' },
    { kind: 'FUND', reference: '100001' },
    { kind: 'HOLDING', reference: 'SOLD' },
  ],
};
const ASSETS: GoalAsset[] = [
  { kind: 'HOLDING', reference: 'CHIP', name: 'CHIP', value: 100 },
  { kind: 'FUND', reference: '100001', name: 'Fund', value: 300 },
  { kind: 'HOLDING', reference: 'OTHER', name: 'OTHER', value: 900 },
];

describe('goalProgress', () => {
  it('adds up the linked holdings only and spreads what is missing over the months', () => {
    const progress = goalProgress(GOAL, ASSETS, TODAY);
    expect(progress).toMatchObject({ value: 400, percent: 40, missing: 600, monthsLeft: 10, monthly: 60, withoutValue: ['SOLD'] });
    expect(progress.counted.map(({ name }) => name)).toEqual(['Fund', 'CHIP']);
  });

  it('asks for nothing more when the goal is reached or its date is over', () => {
    expect(goalProgress({ ...GOAL, targetAmount: 200 }, ASSETS, TODAY)).toMatchObject({ percent: 200, missing: 0, monthly: null });
    expect(goalProgress({ ...GOAL, targetDate: '2026-01-01' }, ASSETS, TODAY)).toMatchObject({ monthsLeft: 0, monthly: null });
  });

  it('counts both plans of a fund together', () => {
    const plan = (currentValue: number | null) => ({ schemeCode: '1', name: 'Fund', currentValue }) as FundPosition;
    expect(fundAssets([plan(10), plan(5), plan(null)])).toEqual([{ kind: 'FUND', reference: '1', name: 'Fund', value: 15 }]);
  });

  it('writes the time that is left', () => {
    expect([1, 12, 27].map(timeLeftText)).toEqual(['1 month left', '1 year left', '2 years and 3 months left']);
  });
});
