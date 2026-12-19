import { describe, expect, it } from 'vitest';
import { MISSING, formatMoney, formatSignedMoney } from './dashboard-format';

describe('dashboard money', () => {
  it('rounds dollars and rupees to whole units, with the digit grouping of each currency', () => {
    expect(formatMoney(1234.56, 'USD')).toBe('$1,235');
    expect(formatMoney(1234567.4, 'INR')).toBe('₹12,34,567');
    expect(formatMoney(0.49, 'USD')).toBe('$0');
    expect(formatMoney(-2500.5, 'USD')).toBe('-$2,500');
  });

  it('never shows a minus or plus sign on an amount that rounds to zero', () => {
    expect(formatMoney(-0.4, 'USD')).toBe('$0');
    expect(formatSignedMoney(-0.4, 'USD')).toBe('$0');
    expect(formatSignedMoney(0.4, 'INR')).toBe('₹0');
  });

  it('marks a real gain with + and keeps the minus of a loss', () => {
    expect(formatSignedMoney(99.6, 'USD')).toBe('+$100');
    expect(formatSignedMoney(-99.6, 'USD')).toBe('-$100');
  });

  it('shows a dash for a missing value', () => {
    expect(formatMoney(null, 'USD')).toBe(MISSING);
    expect(formatSignedMoney(undefined, 'INR')).toBe(MISSING);
  });
});
