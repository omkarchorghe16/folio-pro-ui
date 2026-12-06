/** The ETF page's markets; the same two as the IPO page. */
export type EtfMarket = 'US' | 'India';

/** A group is an ETF type (Large cap, Index, Hybrid…) or a sector (Banking, IT…). */
export type EtfGroupKind = 'TYPE' | 'SECTOR';

export interface EtfGroup {
  id: number;
  kind: EtfGroupKind;
  name: string;
  description?: string | null;
  sortOrder: number;
  /** The ETFs in the group, in the user's order. */
  etfIds: number[];
}

export interface Etf {
  id: number;
  symbol: string;
  name?: string | null;
  notes?: string | null;
  favorite: boolean;
}

/** Types come before sectors, each kind in its own order. */
export interface EtfCatalog {
  market: string;
  categories: EtfGroup[];
  etfs: Etf[];
}

export interface NewEtf {
  symbol: string;
  name: string | null;
  notes: string | null;
  categoryIds: number[];
}

export interface NewEtfGroup {
  kind: EtfGroupKind;
  name: string;
  description: string | null;
}

/** What an import did; it only adds. */
export interface EtfImportResult {
  market: string;
  categoriesAdded: number;
  etfsAdded: number;
  membershipsAdded: number;
  rowsSkipped: number;
}
