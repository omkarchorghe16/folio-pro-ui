import { formatSignedPercent } from '../../dashboard/dashboard-format';
import { YearlyReturnState } from './fund-calculations';
import { SoldFund } from './fund-sales';

/** The yearly return; the profit so far in the first year, which is not scaled to a year; or in a few words why there is none. */
export function yearlyReturnText({
  yearlyReturn,
  yearlyReturnState,
  profitPercent,
}: {
  yearlyReturn: number | null;
  yearlyReturnState: YearlyReturnState;
  profitPercent: number | null;
}): string {
  switch (yearlyReturnState) {
    case 'ESTIMATED':
      return `≈ ${formatSignedPercent(yearlyReturn)}`;
    case 'SHORT':
      return `${formatSignedPercent(profitPercent)} so far`;
    case 'NO_DATE':
      return 'Add the date';
    case 'WRONG_DATE':
      return 'Check the date';
    default:
      return formatSignedPercent(yearlyReturn);
  }
}

/** Of sold units: per year, or the whole profit when they were held for less than a year. */
export function soldReturnText({
  yearlyReturn,
  profitPercent,
  heldMonths,
}: Pick<SoldFund, 'yearlyReturn' | 'profitPercent' | 'heldMonths'>): string {
  return yearlyReturn === null && (heldMonths === null || heldMonths >= 12)
    ? 'Not known'
    : formatSignedPercent(yearlyReturn ?? profitPercent);
}

/** "5 years", "2 yr 5 mo" or "11 months". */
export function heldText({ heldMonths, isHeldEstimated }: { heldMonths: number | null; isHeldEstimated: boolean }): string {
  if (heldMonths === null) {
    return 'Not known';
  }
  const [years, months] = [Math.floor(heldMonths / 12), heldMonths % 12];
  const text = !heldMonths
    ? 'Under 1 month'
    : !years
      ? `${months} ${months === 1 ? 'month' : 'months'}`
      : !months
        ? `${years} ${years === 1 ? 'year' : 'years'}`
        : `${years} yr ${months} mo`;
  return isHeldEstimated ? `≈ ${text}` : text;
}
