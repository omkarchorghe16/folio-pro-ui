import { WatchlistMetricKey } from '../../../core/portfolio/wealth.models';
import { CompanyFacts } from '../../../core/market/market-polling';

export type Metrics = Partial<Record<WatchlistMetricKey, string | number>>;

/** Copies company facts into the columns of the same names; yes/no facts are shown as text. */
export function addCompanyFacts(metrics: Metrics, facts: CompanyFacts | undefined): void {
  for (const [key, value] of Object.entries(facts ?? {})) {
    metrics[key as WatchlistMetricKey] = cellValue(value);
  }
}

export function cellValue(value: string | number | boolean): string | number {
  return typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value;
}
