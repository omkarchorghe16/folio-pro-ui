import { describe, expect, it } from 'vitest';
import { MISSING, formatExactQuantity, formatMoney, formatQuantity, formatShare, formatSignedMoney } from './dashboard-format';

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

describe('dashboard decimals', () => {
  it('shows a share with two decimals', () => {
    expect(formatShare(12.345)).toBe('12.35%');
    expect(formatShare(50)).toBe('50.00%');
  });

  it('shows units with at most two decimals, and never a holding as zero', () => {
    expect(formatQuantity(1234.5678)).toBe('1,234.57');
    expect(formatQuantity(10)).toBe('10');
    expect(formatQuantity(0.00012)).toBe('<0.01');
    expect(formatQuantity(0)).toBe('0');
    expect(formatQuantity(null)).toBe(MISSING);
  });

  it('keeps every decimal where units are typed or checked', () => {
    expect(formatExactQuantity(1234.56781234)).toBe('1,234.56781234');
  });
});
