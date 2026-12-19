import { Pipe, PipeTransform } from '@angular/core';
import { DateStyle, formatDate } from '../../core/preferences/display-format';

/** A date or date-time written in the format chosen on the Settings page: `{{ value | appDate }}` or `| appDate:'dateTime'`. */
@Pipe({ name: 'appDate', standalone: true })
export class AppDatePipe implements PipeTransform {
  transform(value: string | number | Date | null | undefined, style: DateStyle = 'date'): string {
    return formatDate(value, style);
  }
}
