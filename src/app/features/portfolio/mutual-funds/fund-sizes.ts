/** How much of a fund is in large, mid and small companies, from the companies in its last published portfolio. */
import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { SIZE_NAMES, sizeOfCompany } from '../../dashboard/size-allocation-calculations';
import { FundBasis, FundPosition, displayName } from './fund-calculations';
import { isShare } from './fund-overlap';

export type FundSize = 'LARGE' | 'MID' | 'SMALL' | 'FOREIGN' | 'UNKNOWN' | 'REST';

/** In this order everywhere, so that funds can be compared. */
export const FUND_SIZE_NAMES: Readonly<Record<FundSize, string>> = {
  LARGE: SIZE_NAMES.LARGE,
  MID: SIZE_NAMES.MID,
  SMALL: SIZE_NAMES.SMALL,
  FOREIGN: 'Foreign companies',
  UNKNOWN: 'Size not known',
  REST: 'Cash, bonds and other',
};

export interface FundSizeShare {
  size: FundSize;
  /** Percent of the fund, or of all funds. */
  percent: number;
}

export interface FundSizeRow {
  key: string;
  name: string;
  /** Null when the fund has no value. */
  amount: number | null;
  /** Empty when the fund's portfolio is not known. Large, mid and small are always there otherwise. */
  shares: FundSizeShare[];
}

const RUPEES_PER_CRORE = 1e7;
const ALWAYS_SHOWN: readonly FundSize[] = ['LARGE', 'MID', 'SMALL'];
/** Less than this rounds to 0.0%. */
const TOO_SMALL = 0.05;

/** Percent of the fund by company size; empty when no holdings are published. */
export function sizesOf(fund: MfFundDetail | null): Map<FundSize, number> {
  const sizes = new Map<FundSize, number>();
  if (!fund?.holdings?.length) {
    return sizes;
  }
  let known = 0;
  for (const holding of fund.holdings) {
    const weight = holding.weightPercent ?? 0;
    if (weight <= 0 || !isShare(holding)) {
      continue;
    }
    const size = holding.instrumentName?.trim().toLowerCase().startsWith('foreign')
      ? 'FOREIGN'
      : holding.companyMarketCapCrore
        ? (sizeOfCompany('India', holding.companyMarketCapCrore * RUPEES_PER_CRORE) as FundSize)
        : 'UNKNOWN';
    sizes.set(size, (sizes.get(size) ?? 0) + weight);
    known += weight;
  }
  // More than 100% (borrowed money) is scaled back.
  if (known > 100) {
    sizes.forEach((percent, size) => sizes.set(size, (percent * 100) / known));
  }
  sizes.set('REST', Math.max(0, 100 - known));
  return sizes;
}

/** Each fund with its sizes, and all of them together, weighted by the money in each. */
export function fundSizes(positions: readonly FundPosition[], basis: FundBasis): { all: FundSizeRow | null; funds: FundSizeRow[] } {
  const together = new Map<FundSize, number>();
  let total = 0;
  const funds = positions.map((position): FundSizeRow => {
    const sizes = sizesOf(position.fund);
    const amount = position[basis];
    if (sizes.size && amount) {
      total += amount;
      sizes.forEach((percent, size) => together.set(size, (together.get(size) ?? 0) + percent * amount));
    }
    return { key: position.key, name: displayName(position), amount, shares: inOrder(sizes) };
  });
  together.forEach((weighted, size) => together.set(size, weighted / total));
  return { all: total ? { key: 'all', name: 'All your funds', amount: total, shares: inOrder(together) } : null, funds };
}

function inOrder(sizes: ReadonlyMap<FundSize, number>): FundSizeShare[] {
  if (!sizes.size) {
    return [];
  }
  return (Object.keys(FUND_SIZE_NAMES) as FundSize[])
    .map((size) => ({ size, percent: sizes.get(size) ?? 0 }))
    .filter(({ size, percent }) => ALWAYS_SHOWN.includes(size) || percent >= TOO_SMALL);
}
