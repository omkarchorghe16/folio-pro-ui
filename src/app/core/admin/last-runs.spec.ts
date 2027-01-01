import { describe, expect, it } from 'vitest';
import { ADMIN_ACTIONS } from './admin-actions';
import { ScheduledJob } from './jobs.service';
import { lastRunsOf } from './last-runs';

const job = (values: Partial<ScheduledJob>): ScheduledJob => ({
  job: 'DIGEST',
  title: 'News digest',
  schedule: '',
  description: '',
  enabled: false,
  lastRunAt: null,
  lastRunOk: null,
  lastManualRunAt: null,
  lastManualRunOk: null,
  ...values,
});
const action = (id: string) => ADMIN_ACTIONS.find((item) => item.id === id)!;

describe('lastRunsOf', () => {
  it('shows the later of the run by the schedule and the run by hand', () => {
    const both = { lastRunAt: '2026-12-25T15:00:00Z', lastRunOk: false, lastManualRunAt: '2026-12-26T15:00:00Z', lastManualRunOk: true };
    expect(lastRunsOf(action('daily-digest'), [job(both)], [])).toEqual([
      { key: 'DIGEST', title: '', at: both.lastManualRunAt, ok: true, startedBy: 'by hand', enabled: false },
    ]);
    const [older] = lastRunsOf(action('daily-digest'), [job({ ...both, lastManualRunAt: '2026-12-24T15:00:00Z' })], []);
    expect(older).toMatchObject({ at: both.lastRunAt, ok: false, startedBy: 'by its schedule' });
  });

  it('has no time for a job that never ran, and names the jobs of a card with two', () => {
    const jobs = [job({ job: 'MUTUAL_FUND_LIST', title: 'Prices' }), job({ job: 'MUTUAL_FUND_DETAILS', title: 'Details' }), job({})];
    const runs = lastRunsOf(action('mutual-fund-sync'), jobs, []);
    expect(runs.map(({ title, at }) => [title, at])).toEqual([
      ['Prices', null],
      ['Details', null],
    ]);
  });

  it('every action of the Admin page has a last run', () => {
    expect(ADMIN_ACTIONS.filter((item) => !item.jobs?.length && !item.check)).toEqual([]);
  });
});
