import { formatMoney, profileNumber, timestamp, toSortableNumber } from './profile-values';
import { indiaApiSymbol } from '../../../shared/utils/india-symbol';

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
    expect(formatMoney(8.124e12, 'INR')).toBe('₹8,12,400 Cr');
    expect(formatMoney(-8.124e11, 'INR')).toBe('-₹81,240 Cr');
    expect(formatMoney(4.52e8, 'INR')).toBe('₹45.20 Cr');
    expect(formatMoney(2.5e5, 'INR')).toBe('₹0.03 Cr');
    expect(formatMoney(4.52e8, 'USD')).toBe('$452.00M');
    expect(formatMoney('—', 'USD')).toBe('—');
  });

  it('returns no time for a missing or unreadable date', () => {
    expect(timestamp(undefined)).toBeUndefined();
    expect(timestamp('soon')).toBeUndefined();
    expect(timestamp('2026-11-20T00:00:00Z')).toBe(Date.UTC(2026, 10, 20));
  });
});
