import { formatMoney, indiaApiSymbol, profileNumber, timestamp, toSortableNumber } from './profile-values';

describe('profile values', () => {
  it('uses the bare NSE symbol', () => {
    expect(indiaApiSymbol(' reliance.ns ')).toBe('RELIANCE');
    expect(indiaApiSymbol('M&M')).toBe('M&M');
  });

  it('reads formatted numbers and rejects other text', () => {
    expect(toSortableNumber('$1,234.5')).toBe(1234.5);
    expect(toSortableNumber('3.4%')).toBe(3.4);
    expect(toSortableNumber('Technology')).toBeNull();
    expect(profileNumber('')).toBeUndefined();
    expect(profileNumber(Number.NaN)).toBeUndefined();
  });

  it('shortens money by currency', () => {
    expect(formatMoney(3.25e12, 'USD')).toBe('$3.25T');
    expect(formatMoney(-8.124e11, 'INR')).toBe('-₹812.40B');
    expect(formatMoney('—', 'USD')).toBe('—');
  });

  it('returns no time for a missing or unreadable date', () => {
    expect(timestamp(undefined)).toBeUndefined();
    expect(timestamp('soon')).toBeUndefined();
    expect(timestamp('2026-11-20T00:00:00Z')).toBe(Date.UTC(2026, 10, 20));
  });
});
