import { signal } from '@angular/core';

/** 19 Dec 2026, Dec 19, 2026 or 2026-12-19. */
export type DateFormat = 'DMY' | 'MDY' | 'ISO';
/** AUTO groups digits by the currency (Indian for rupees), the others always the same way. */
export type NumberFormat = 'AUTO' | 'INTERNATIONAL' | 'INDIAN';

/**
 * How dates and numbers read, as the person chose on the Settings page. PreferencesService keeps these current; they are
 * signals in a module so that the pure formatting helpers of every page can read them without being given a service.
 */
export const displayFormats = {
  date: signal<DateFormat>('DMY'),
  number: signal<NumberFormat>('AUTO'),
};

/** What part of a moment to write: a day, a day with the time, the time alone, a month, or a day with the month spelled out. */
export type DateStyle = 'date' | 'dateTime' | 'time' | 'monthYear' | 'longDate';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_ONLY = /^(\d{4})-(\d{2})$/;

interface Moment {
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number | null;
}

/**
 * The locale to group digits with: the person's choice, or by currency when it is AUTO (Indian grouping, 12,34,567, for
 * rupees and the international one, 1,234,567, for everything else).
 */
export function numberLocale(isIndian: boolean): 'en-IN' | 'en-US' {
  const choice = displayFormats.number();
  return choice === 'INDIAN' ? 'en-IN' : choice === 'INTERNATIONAL' ? 'en-US' : isIndian ? 'en-IN' : 'en-US';
}

/**
 * Writes a moment as the person's date format says; "—" when there is none or it is unreadable. A plain day (2026-12-08) is
 * never moved by a time zone; a date-time is written in the browser's time zone, or `timeZone` when given.
 */
export function formatDate(value: string | number | Date | null | undefined, style: DateStyle = 'date', timeZone?: string): string {
  const moment = toMoment(value, timeZone);
  if (!moment) {
    return '—';
  }
  const format = displayFormats.date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  const short = SHORT_MONTHS[moment.month - 1];
  const time24 = moment.hour === null ? '' : `${pad(moment.hour)}:${pad(moment.minute ?? 0)}`;
  const hour12 = moment.hour === null ? 0 : moment.hour % 12 || 12;
  const time12 = moment.hour === null ? '' : `${hour12}:${pad(moment.minute ?? 0)} ${moment.hour < 12 ? 'AM' : 'PM'}`;
  const time = format === 'MDY' ? time12 : time24;

  switch (style) {
    case 'time':
      return time || '—';
    case 'monthYear':
      return format === 'ISO' ? `${moment.year}-${pad(moment.month)}` : `${short} ${moment.year}`;
    case 'longDate':
      return format === 'ISO'
        ? isoDay(moment)
        : format === 'MDY'
          ? `${LONG_MONTHS[moment.month - 1]} ${moment.day}, ${moment.year}`
          : `${moment.day} ${LONG_MONTHS[moment.month - 1]} ${moment.year}`;
    default: {
      const day =
        format === 'ISO'
          ? isoDay(moment)
          : format === 'MDY'
            ? `${short} ${moment.day}, ${moment.year}`
            : `${pad(moment.day)} ${short} ${moment.year}`;
      if (style === 'date' || !time) {
        return day;
      }
      return format === 'ISO' ? `${day} ${time}` : `${day}, ${time}`;
    }
  }
}

function isoDay(moment: Moment): string {
  return `${moment.year}-${String(moment.month).padStart(2, '0')}-${String(moment.day).padStart(2, '0')}`;
}

function toMoment(value: string | number | Date | null | undefined, timeZone?: string): Moment | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (typeof value === 'string') {
    const day = DAY_ONLY.exec(value);
    if (day) {
      return { year: Number(day[1]), month: Number(day[2]), day: Number(day[3]), hour: null, minute: null };
    }
    const month = MONTH_ONLY.exec(value);
    if (month) {
      return { year: Number(month[1]), month: Number(month[2]), day: 1, hour: null, minute: null };
    }
  }
  const time = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(time)) {
    return null;
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((entry) => entry.type === type)?.value);
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour') % 24, minute: part('minute') };
}
