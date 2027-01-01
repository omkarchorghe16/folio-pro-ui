import { AdminAction } from './admin-actions';
import { AdminCheckRun } from './admin-checks.service';
import { ScheduledJob } from './jobs.service';

/** The last run of a job or a check, as an Admin card shows it. */
export interface LastRun {
  key: string;
  /** Names the job when the card starts more than one; empty otherwise. */
  title: string;
  /** Null when it never ran. */
  at: string | null;
  ok: boolean;
  /** How a job was started; empty for a check, which only a person starts. */
  startedBy: '' | 'by its schedule' | 'by hand';
  /** Whether the schedule is switched on; null for a check. */
  enabled: boolean | null;
}

/** One entry per job or check of the card; empty while the saved runs are not known. */
export function lastRunsOf(action: AdminAction, jobs: readonly ScheduledJob[], checks: readonly AdminCheckRun[]): LastRun[] {
  const own = jobs.filter(({ job }) => action.jobs?.includes(job));
  const runs = own.map((job) => lastRunOfJob(job, own.length > 1 ? job.title : ''));
  const check = checks.find((run) => run.check === action.check);
  if (check) {
    runs.push({ key: check.check, title: '', at: check.lastRunAt ?? null, ok: check.lastRunOk ?? true, startedBy: '', enabled: null });
  }
  return runs;
}

/** The later one of the last run by the schedule and the last run by hand. */
function lastRunOfJob(job: ScheduledJob, title: string): LastRun {
  const byHand = Date.parse(job.lastManualRunAt ?? '') || 0;
  const bySchedule = Date.parse(job.lastRunAt ?? '') || 0;
  const common = { key: job.job, title, enabled: job.enabled };
  if (!byHand && !bySchedule) {
    return { ...common, at: null, ok: true, startedBy: '' };
  }
  return byHand > bySchedule
    ? { ...common, at: job.lastManualRunAt, ok: job.lastManualRunOk !== false, startedBy: 'by hand' }
    : { ...common, at: job.lastRunAt, ok: job.lastRunOk !== false, startedBy: 'by its schedule' };
}
