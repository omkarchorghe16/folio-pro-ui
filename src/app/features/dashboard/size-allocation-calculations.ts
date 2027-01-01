import { HoldingFacts } from '../../core/portfolio/holding-facts.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { notCompaniesName } from './etf-category';
import { EtfSplit } from './etf-split';
import { HoldingRow } from './holding-calculations';
import { AllocationBasis } from './sector-allocation-calculations';

/** NONE is for what holds no companies, such as gold or bonds. */
export type SizeGroup = 'LARGE' | 'MID' | 'SMALL' | 'NONE';

export const SIZE_NAMES: Readonly<Record<SizeGroup, string>> = {
  LARGE: 'Large cap',
  MID: 'Mid cap',
  SMALL: 'Small cap',
  NONE: 'Not companies',
};

/**
 * The smallest large and mid cap company, in the market's currency. US: the usual $10B and $2B. India: AMFI ranks the
 * companies (100 large, the next 150 mid) twice a year; these are the reported cut-offs of its June 2026 list
 * (₹1.06 lakh crore and ₹33,600 crore). Update them with a new list.
 */
export const SIZE_LIMITS: Readonly<Record<WatchlistMarket, { large: number; mid: number }>> = {
  US: { large: 10e9, mid: 2e9 },
  India: { large: 1.06e12, mid: 3.36e11 },
};

export interface SizedHolding {
  symbol: string;
  name: string;
  isEtf: boolean;
  amount: number;
  share: number;
  /** The person's own pick, asked for only when the size cannot be worked out. */
  isPicked: boolean;
}

export interface SizeSlice {
  /** Null while the size is not known. */
  size: SizeGroup | null;
  amount: number;
  /** Percent of the country's total. */
  share: number;
  /** Largest first. */
  holdings: SizedHolding[];
}

export interface SizeAllocation {
  total: number;
  /** Large, mid and small always; the others only when they hold something. */
  slices: SizeSlice[];
  leftOut: string[];
}

export interface SizeSources {
  facts: ReadonlyMap<string, HoldingFacts>;
  /** The types of each ETF on the ETFs page. */
  etfTypes: ReadonlyMap<string, readonly string[]>;
  /** What is inside each ETF whose companies are known. */
  etfSplits: ReadonlyMap<string, EtfSplit>;
  picked: Readonly<Record<string, SizeGroup>>;
}

export function sizeOfCompany(market: WatchlistMarket, marketValue: number): SizeGroup {
  const { large, mid } = SIZE_LIMITS[market];
  return marketValue >= large ? 'LARGE' : marketValue >= mid ? 'MID' : 'SMALL';
}

const NO_COMPANIES =
  /^(gold$|silver$|broad commodities|oil & natural gas \(|agriculture \(|bitcoin|ethereum|currency$|liquid|government bonds|target maturity|t-bills|us aggregate bonds|tips|municipal|mortgage)|treasury|corporate$|junk|floating rate|em bonds/i;

/**
 * The size of an ETF from its types, or null when they do not tell. The market value the providers give for an ETF is
 * the size of the fund, not of the companies in it, so it is never used.
 */
export function sizeOfEtf(types: readonly string[]): SizeGroup | null {
  const has = (pattern: RegExp): boolean => types.some((type) => pattern.test(type));
  if (has(NO_COMPANIES)) {
    return 'NONE';
  }
  const sizes = [
    has(/large cap|s&p 500|nasdaq 100|nifty 50|sensex|next 50/i) ? 'LARGE' : null,
    has(/mid cap/i) ? 'MID' : null,
    has(/small cap|micro cap/i) ? 'SMALL' : null,
  ].filter((size) => size !== null);
  return sizes.length === 1 ? (sizes[0] as SizeGroup) : null;
}

interface SizePart {
  size: SizeGroup | null;
  percent: number;
  isPicked: boolean;
}

/** An ETF counts for the sizes of the companies in it; without those, for the size its type tells or the person picked. */
function sizePartsOf(market: WatchlistMarket, { holding }: HoldingRow, sources: SizeSources): SizePart[] {
  const isEtf = holding.assetType === 'ETF';
  const marketValue = sources.facts.get(holding.symbol)?.marketCap;
  const types = sources.etfTypes.get(holding.symbol) ?? [];
  const etfSize = notCompaniesName(holding, types) ? 'NONE' : sizeOfEtf(types);
  const known = isEtf ? etfSize : marketValue ? sizeOfCompany(market, marketValue) : null;
  const split = isEtf && known !== 'NONE' ? sources.etfSplits.get(holding.symbol) : undefined;
  return split
    ? [...split.sizes].map(([size, percent]) => ({ size, percent, isPicked: false }))
    : [{ size: known ?? sources.picked[holding.symbol] ?? null, percent: 100, isPicked: known === null }];
}

export function allocateBySize(
  market: WatchlistMarket,
  rows: readonly HoldingRow[],
  basis: AllocationBasis,
  sources: SizeSources,
): SizeAllocation {
  const counted = rows.filter((row) => row[basis] !== null);
  const total = counted.reduce((sum, row) => sum + (row[basis] ?? 0), 0);
  const shareOf = (amount: number): number => (total === 0 ? 0 : (amount / total) * 100);
  const sized = counted.flatMap((row) =>
    sizePartsOf(market, row, sources).map(({ size, percent, isPicked }) => {
      const { symbol, name, assetType } = row.holding;
      const amount = ((row[basis] ?? 0) * percent) / 100;
      return { size, holding: { symbol, name, isEtf: assetType === 'ETF', amount, share: shareOf(amount), isPicked } };
    }),
  );
  const groups: (SizeGroup | null)[] = ['LARGE', 'MID', 'SMALL', 'NONE', null];
  const slices = groups
    .map((size) => {
      const holdings = sized
        .filter((each) => each.size === size)
        .map((each) => each.holding)
        .sort((first, second) => second.amount - first.amount);
      const amount = holdings.reduce((sum, holding) => sum + holding.amount, 0);
      return { size, amount, share: shareOf(amount), holdings };
    })
    .filter(({ size, holdings }) => holdings.length || (size !== null && size !== 'NONE'));
  return { total, slices, leftOut: rows.filter((row) => row[basis] === null).map((row) => row.holding.symbol) };
}
