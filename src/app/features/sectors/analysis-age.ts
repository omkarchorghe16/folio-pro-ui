export type Freshness = 'fresh' | 'aging' | 'old';

export interface AnalysisAge {
  /** Such as "2 weeks old". */
  label: string;
  freshness: Freshness;
  /** What the freshness means, so that it does not rely on color. */
  advice: string;
}

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const AGING_DAYS = 7;
const OLD_DAYS = 30;
const ADVICE: Readonly<Record<Freshness, string>> = {
  fresh: 'Up to date',
  aging: 'Getting old',
  old: 'Fetch new recommended',
};

/** The age of an analysis in whole days, weeks, months or years; null without a readable date. */
export function toAnalysisAge(generatedAt: string | null | undefined, now: Date = new Date()): AnalysisAge | null {
  const time = generatedAt ? Date.parse(generatedAt) : Number.NaN;
  if (Number.isNaN(time)) {
    return null;
  }
  const days = Math.max(0, Math.floor((now.getTime() - time) / DAY_MILLISECONDS));
  const freshness: Freshness = days < AGING_DAYS ? 'fresh' : days < OLD_DAYS ? 'aging' : 'old';
  return { label: toLabel(days), freshness, advice: ADVICE[freshness] };
}

function toLabel(days: number): string {
  if (days === 0) {
    return 'Less than a day old';
  }
  if (days < 7) {
    return count(days, 'day');
  }
  if (days < 30) {
    return count(Math.floor(days / 7), 'week');
  }
  return days < 365 ? count(Math.floor(days / 30), 'month') : count(Math.floor(days / 365), 'year');
}

function count(amount: number, unit: string): string {
  return `${amount} ${unit}${amount === 1 ? '' : 's'} old`;
}
