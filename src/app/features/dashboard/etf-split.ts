import { EtfCompany, EtfHoldings } from '../../core/market/etf-holdings.service';
import { standardSector } from './sector-names';
import { SizeGroup, sizeOfCompany } from './size-allocation-calculations';

/** How the money in one ETF is spread over its companies, in percent that add up to 100. Null stands for not known. */
export interface EtfSplit {
  sizes: ReadonlyMap<SizeGroup | null, number>;
  sectors: ReadonlyMap<string | null, number>;
}

/** Funds that ETFs park their cash in; they are reported as shares. */
const CASH_FUND = /ultra.?short|money market|t-bill|treasury (bill|fund|portfolio|obligation)|government (fund|portfolio|obligation)/i;

/**
 * Looks inside each ETF whose companies are known. Cash and derivatives are spread over the companies, because the derivatives
 * of a fund such as MAGS follow the same companies.
 */
export function splitEtfs(etfs: readonly EtfHoldings[]): ReadonlyMap<string, EtfSplit> {
  const splits = new Map<string, EtfSplit>();
  for (const { symbol, companies } of etfs) {
    const counted = companies.filter(({ name }) => !CASH_FUND.test(name));
    if (counted.length) {
      splits.set(symbol, {
        sizes: percentBy(counted, ({ marketCap, size }) => (marketCap ? sizeOfCompany('US', marketCap) : (size ?? null))),
        sectors: percentBy(counted, ({ sector }) => standardSector(sector)),
      });
    }
  }
  return splits;
}

function percentBy<Key>(companies: readonly EtfCompany[], keyOf: (company: EtfCompany) => Key): Map<Key, number> {
  const total = companies.reduce((sum, { weightPercent }) => sum + weightPercent, 0);
  const percents = new Map<Key, number>();
  for (const company of companies) {
    const key = keyOf(company);
    percents.set(key, (percents.get(key) ?? 0) + (company.weightPercent / total) * 100);
  }
  return percents;
}
