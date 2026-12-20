import { describe, expect, it } from 'vitest';
import { toAnalysisAge } from './analysis-age';

const NOW = new Date('2026-11-29T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

describe('analysis age', () => {
  it('words the age in the largest whole unit', () => {
    const labels = [0, 1, 6, 7, 20, 29, 30, 75, 400].map((days) => toAnalysisAge(daysAgo(days), NOW)?.label);

    expect(labels).toEqual([
      'Less than a day old',
      '1 day old',
      '6 days old',
      '1 week old',
      '2 weeks old',
      '4 weeks old',
      '1 month old',
      '2 months old',
      '1 year old',
    ]);
  });

  it('advises a new fetch from 30 days on', () => {
    expect([6, 7, 29, 30].map((days) => toAnalysisAge(daysAgo(days), NOW)?.freshness)).toEqual(['fresh', 'aging', 'aging', 'old']);
  });

  it('says nothing without a date', () => {
    expect(toAnalysisAge(null, NOW)).toBeNull();
    expect(toAnalysisAge('unknown', NOW)).toBeNull();
  });
});
