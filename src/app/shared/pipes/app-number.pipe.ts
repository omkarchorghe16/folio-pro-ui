import { Pipe, PipeTransform } from '@angular/core';
import { numberLocale } from '../../core/preferences/display-format';

/**
 * A number with the digit grouping chosen on the Settings page: `{{ price | appNumber:'1.2-2' }}`. The digits format is
 * Angular's (`min-int.min-max fraction digits`); `indian` says the amount is in rupees, so that "automatic" groups it the
 * Indian way.
 */
@Pipe({ name: 'appNumber', standalone: true })
export class AppNumberPipe implements PipeTransform {
  transform(value: number | null | undefined, digits = '1.0-3', indian = false): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    const [integer, fraction = '0-3'] = digits.split('.');
    const [min, max] = fraction.split('-').map(Number);
    return new Intl.NumberFormat(numberLocale(indian), {
      minimumIntegerDigits: Number(integer) || 1,
      minimumFractionDigits: min,
      maximumFractionDigits: max ?? min,
    }).format(value);
  }
}
