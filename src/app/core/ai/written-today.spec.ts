import { describe, expect, it } from 'vitest';
import { isWrittenToday } from './written-today';

describe('isWrittenToday', () => {
  const now = new Date(2026, 11, 31, 0, 10);

  it('goes by the calendar day, not by 24 hours', () => {
    expect(isWrittenToday(new Date(2026, 11, 31, 0, 1).toISOString(), now)).toBe(true);
    expect(isWrittenToday(new Date(2026, 11, 30, 23, 59).toISOString(), now)).toBe(false);
  });

  it('is false without a readable time', () => {
    expect(isWrittenToday(null, now)).toBe(false);
    expect(isWrittenToday('soon', now)).toBe(false);
  });
});
