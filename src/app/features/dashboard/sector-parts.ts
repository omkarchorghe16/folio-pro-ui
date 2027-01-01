import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { notCompaniesName } from './etf-category';
import { EtfSplit } from './etf-split';
import { HoldingRow } from './holding-calculations';
import { SectorPart } from './sector-allocation-calculations';
import { standardSector } from './sector-names';

export const SECTOR_NOT_KNOWN = 'Sector not known';

export interface SectorSources {
  etfSplits: ReadonlyMap<string, EtfSplit>;
  /** The types of each ETF on the ETFs page. */
  etfTypes: ReadonlyMap<string, readonly string[]>;
}

/**
 * The sectors one holding counts for. An ETF is no sector itself: it counts for the sectors of the companies in it, where these
 * are known or estimated. India otherwise keeps the sectors as they are saved.
 */
export function sectorPartsOf(market: WatchlistMarket, { holding }: HoldingRow, sources: SectorSources): SectorPart[] {
  const saved = holding.sector?.trim() || null;
  const split = holding.assetType === 'ETF' ? sources.etfSplits.get(holding.symbol) : undefined;
  if (split) {
    return [...split.sectors].map(([name, percent]) => ({ name: name ?? SECTOR_NOT_KNOWN, percent }));
  }
  const whole = (name: string | null): SectorPart[] => [{ name: name ?? SECTOR_NOT_KNOWN, percent: 100 }];
  if (market === 'India') {
    return whole(saved);
  }
  if (holding.assetType !== 'ETF') {
    return whole(standardSector(saved) ?? saved);
  }
  const types = sources.etfTypes.get(holding.symbol) ?? [];
  return whole(
    notCompaniesName(holding, types) ?? [saved, ...types, holding.name].map((text) => standardSector(text)).find((name) => name) ?? null,
  );
}
