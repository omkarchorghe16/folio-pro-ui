import { displayFormats, formatDate, numberLocale } from './display-format';

describe('formatDate', () => {
  afterEach(() => {
    displayFormats.date.set('DMY');
    displayFormats.number.set('AUTO');
  });

  it('writes a plain day the same in any time zone and in each format', () => {
    expect(formatDate('2026-12-08')).toBe('08 Dec 2026');
    displayFormats.date.set('MDY');
    expect(formatDate('2026-12-08')).toBe('Dec 8, 2026');
    displayFormats.date.set('ISO');
    expect(formatDate('2026-12-08')).toBe('2026-12-08');
  });

  it('writes a date-time in the requested zone, 24 hours except in the US format', () => {
    const moment = '2026-12-08T09:35:00Z';
    expect(formatDate(moment, 'dateTime', 'Asia/Kolkata')).toBe('08 Dec 2026, 15:05');
    expect(formatDate(moment, 'time', 'UTC')).toBe('09:35');
    displayFormats.date.set('MDY');
    expect(formatDate(moment, 'dateTime', 'Asia/Kolkata')).toBe('Dec 8, 2026, 3:05 PM');
    expect(formatDate(moment, 'time', 'UTC')).toBe('9:35 AM');
    displayFormats.date.set('ISO');
    expect(formatDate(moment, 'dateTime', 'Asia/Kolkata')).toBe('2026-12-08 15:05');
  });

  it('writes months and long days', () => {
    expect(formatDate('2026-11', 'monthYear')).toBe('Nov 2026');
    expect(formatDate('2026-12-07', 'longDate')).toBe('7 December 2026');
    displayFormats.date.set('MDY');
    expect(formatDate('2026-12-07', 'longDate')).toBe('December 7, 2026');
    displayFormats.date.set('ISO');
    expect(formatDate('2026-11', 'monthYear')).toBe('2026-11');
  });

  it('shows a dash for nothing or for text that is not a date', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('soon')).toBe('—');
    expect(formatDate('2026-12-08', 'time')).toBe('—');
  });

  it('chooses the digit grouping by the setting, or by the currency when automatic', () => {
    expect(numberLocale(true)).toBe('en-IN');
    expect(numberLocale(false)).toBe('en-US');
    displayFormats.number.set('INTERNATIONAL');
    expect(numberLocale(true)).toBe('en-US');
    displayFormats.number.set('INDIAN');
    expect(numberLocale(false)).toBe('en-IN');
  });
});
