/** Formats the AI numbers of Admin > Metrics. A missing value is an em dash. */

const NONE = '—';

/** 0.4 → "0.4 s", 12 → "12 s", 95 → "1 min 35 s", 3700 → "1 h 02 min". */
export function seconds(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return NONE;
  }
  if (value < 1) {
    return `${value.toFixed(1)} s`;
  }
  const whole = Math.round(value);
  if (whole < 60) {
    return `${whole} s`;
  }
  if (whole < 3600) {
    return `${Math.floor(whole / 60)} min ${String(whole % 60).padStart(2, '0')} s`;
  }
  return `${Math.floor(whole / 3600)} h ${String(Math.floor((whole % 3600) / 60)).padStart(2, '0')} min`;
}

/** 0.953 → "95.3%". */
export function percent(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? NONE : `${(value * 100).toFixed(1)}%`;
}

/** A count from Prometheus' increase(), which is fractional: 19.97 → "20". */
export function count(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? NONE : Math.round(value).toLocaleString('en-US');
}

/** "sector" → "Sector", "etf_type" → "Etf type", "mutual_fund" → "Mutual fund". */
export function kindName(type: string): string {
  const text = type.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "GEMINI" → "Gemini". */
export function providerName(provider: string): string {
  return provider.charAt(0).toUpperCase() + provider.slice(1).toLowerCase();
}

/** The status colour of a share that gave an answer: good from 95%, a warning from 80%, else bad; none without data. */
export function ratioTone(value: number | null | undefined): 'good' | 'warn' | 'bad' | 'none' {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'none';
  }
  return value >= 0.95 ? 'good' : value >= 0.8 ? 'warn' : 'bad';
}
