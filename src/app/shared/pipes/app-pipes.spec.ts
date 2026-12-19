import { displayFormats } from '../../core/preferences/display-format';
import { AppDatePipe } from './app-date.pipe';
import { AppNumberPipe } from './app-number.pipe';

describe('appDate and appNumber', () => {
  afterEach(() => {
    displayFormats.date.set('DMY');
    displayFormats.number.set('AUTO');
  });

  it('writes dates in the chosen format', () => {
    const pipe = new AppDatePipe();
    expect(pipe.transform('2026-12-08')).toBe('08 Dec 2026');
    displayFormats.date.set('ISO');
    expect(pipe.transform('2026-12-08')).toBe('2026-12-08');
    expect(pipe.transform(null)).toBe('—');
  });

  it('groups digits as chosen and keeps the fraction digits', () => {
    const pipe = new AppNumberPipe();
    expect(pipe.transform(1234567.891, '1.2-2')).toBe('1,234,567.89');
    expect(pipe.transform(1234567.891, '1.2-2', true)).toBe('12,34,567.89');
    displayFormats.number.set('INDIAN');
    expect(pipe.transform(1234567, '1.0-0')).toBe('12,34,567');
    displayFormats.number.set('INTERNATIONAL');
    expect(pipe.transform(1234567, '1.0-0', true)).toBe('1,234,567');
    expect(pipe.transform(undefined)).toBe('—');
  });
});
