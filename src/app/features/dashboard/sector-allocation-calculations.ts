import { HoldingRow } from './holding-calculations';

/** What one country's stocks & ETFs table shows; the sector allocation uses the same rows. */
export interface HoldingsState {
  rows: readonly HoldingRow[];
  loading: boolean;
  failed: boolean;
  /** True while the first prices are on their way. */
  pricing?: boolean;
}

/** Money that was put in, or what it is worth now. */
export type AllocationBasis = 'invested' | 'currentValue';

export interface SectorHolding {
  symbol: string;
  name: string;
  amount: number;
  share: number;
}

export interface SectorSlice {
  name: string;
  amount: number;
  /** Percent of the country's total. */
  share: number;
  /** Largest first. */
  holdings: SectorHolding[];
}

export interface SectorAllocation {
  total: number;
  holdingCount: number;
  /** Largest first. */
  slices: SectorSlice[];
  /** Symbols without an amount, because the quantity (or the price, for the current value) is missing. */
  leftOut: string[];
}

/** The part of one holding that counts for a sector, in percent of the holding. */
export interface SectorPart {
  name: string;
  percent: number;
}

export function allocateBySector(
  rows: readonly HoldingRow[],
  basis: AllocationBasis,
  partsOf: (row: HoldingRow) => readonly SectorPart[],
): SectorAllocation {
  const counted = rows.filter((row) => row[basis] !== null);
  const total = counted.reduce((sum, row) => sum + (row[basis] ?? 0), 0);
  const shareOf = (amount: number): number => (total === 0 ? 0 : (amount / total) * 100);
  const bySector = new Map<string, SectorHolding[]>();
  for (const row of counted) {
    for (const { name, percent } of partsOf(row)) {
      const amount = ((row[basis] ?? 0) * percent) / 100;
      const holding = { symbol: row.holding.symbol, name: row.holding.name, amount, share: shareOf(amount) };
      bySector.set(name, [...(bySector.get(name) ?? []), holding]);
    }
  }
  const slices = [...bySector]
    .map(([name, holdings]) => {
      const amount = holdings.reduce((sum, holding) => sum + holding.amount, 0);
      return { name, amount, share: shareOf(amount), holdings: holdings.sort(byAmount) };
    })
    .sort(byAmount);
  return {
    total,
    holdingCount: counted.length,
    slices,
    leftOut: rows.filter((row) => row[basis] === null).map((row) => row.holding.symbol),
  };
}

function byAmount(first: { amount: number }, second: { amount: number }): number {
  return second.amount - first.amount;
}
