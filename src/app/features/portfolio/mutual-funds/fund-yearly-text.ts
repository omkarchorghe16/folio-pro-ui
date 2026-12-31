import { formatSignedPercent } from '../../dashboard/dashboard-format';
import { YearlyReturnState } from './fund-calculations';

/** The yearly return, or in a few words why there is none. */
export function yearlyReturnText({
  yearlyReturn,
  yearlyReturnState,
}: {
  yearlyReturn: number | null;
  yearlyReturnState: YearlyReturnState;
}): string {
  switch (yearlyReturnState) {
    case 'ESTIMATED':
      return `≈ ${formatSignedPercent(yearlyReturn)}`;
    case 'SHORT':
      return 'Under 1 year';
    case 'NO_DATE':
      return 'Add the date';
    case 'WRONG_DATE':
      return 'Check the date';
    default:
      return formatSignedPercent(yearlyReturn);
  }
}
