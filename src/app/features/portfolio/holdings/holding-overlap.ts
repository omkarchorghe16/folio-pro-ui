/** Which companies the person holds more than once through US ETFs and own shares, and how the holdings split up. */
import { EtfHoldings } from '../../../core/market/etf-holdings.service';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { FundSlice } from '../mutual-funds/fund-calculations';
import { Basket, Company, OwnShares, companyKey } from '../mutual-funds/fund-overlap';

/** The ends of US names that say what kind of share or company it is, not which one. */
const NAME_ENDING =
  / (class [a-c]|cl [a-c]|common|capital|ordinary|stock|shares?|american depositary|sponsored|adr|ads|the|incorporated|inc|corporation|company|limited|ltd|plc|nv|sa|se|ag)$/;

/** "Alphabet Inc. - Class A Common Stock" and "ALPHABET INC" are the same company. */
export function usCompanyKey(name: string): string {
  let key = companyKey(name.split(' - ')[0]);
  while (NAME_ENDING.test(key)) {
    key = key.replace(NAME_ENDING, '');
  }
  return key;
}

/** Gives a company the same key wherever it turns up: by any of its ids, or else by its name. */
function companyKeys(): (ids: readonly string[], name: string) => string {
  const known = new Map<string, string>();
  return (ids, name) => {
    const all = [...ids, `NAME:${usCompanyKey(name)}`];
    const key = all.map((id) => known.get(id)).find((found) => found !== undefined) ?? all[0];
    all.filter((id) => !known.has(id)).forEach((id) => known.set(id, key));
    return key;
  };
}

export interface EtfOverlap {
  baskets: Basket[];
  own: OwnShares[];
}

/** The US ETFs whose companies are known, and the person's own shares, with one key per company. */
export function toBaskets(rows: readonly HoldingRow[], etfs: readonly EtfHoldings[]): EtfOverlap {
  const keyOf = companyKeys();
  const baskets = etfs.flatMap(({ symbol, companies }) => {
    const row = rows.find(({ holding }) => holding.symbol === symbol);
    if (!row || !companies.length) {
      return [];
    }
    const byKey = new Map<string, Company>();
    for (const { name, ids, weightPercent } of companies) {
      const key = keyOf(ids, name);
      const same = byKey.get(key);
      byKey.set(key, { name: same?.name ?? name, weight: (same?.weight ?? 0) + weightPercent });
    }
    return [{ key: symbol, name: symbol, amount: row.currentValue, companies: byKey }];
  });
  const own = rows
    .filter(({ holding }) => holding.assetType === 'STOCK')
    .map(({ holding, currentValue }) => ({
      companyKey: keyOf([`TICKER:${holding.symbol}`], holding.name),
      companyName: holding.name.split(' - ')[0],
      symbol: holding.symbol,
      amount: currentValue,
    }));
  return { baskets, own };
}

/** Stocks together, and the ETFs by their type on the ETFs page; the first one when an ETF has several. */
export function sliceByKind(rows: readonly HoldingRow[], etfTypes: ReadonlyMap<string, readonly string[]>): FundSlice[] {
  return sliceBy(rows, ({ holding }) =>
    holding.assetType === 'ETF' ? `ETF: ${etfTypes.get(holding.symbol)?.[0] ?? 'type not set'}` : 'Stocks',
  );
}

export function sliceBySectorOf(rows: readonly HoldingRow[]): FundSlice[] {
  return sliceBy(rows, ({ holding }) => holding.sector?.trim() || 'No sector');
}

/** By current value, largest first. A holding without a value is left out. */
export function sliceBy(rows: readonly HoldingRow[], nameOf: (row: HoldingRow) => string): FundSlice[] {
  const total = rows.reduce((sum, { currentValue }) => sum + (currentValue ?? 0), 0);
  const shareOf = (amount: number): number => (total ? (amount / total) * 100 : 0);
  const byName = new Map<string, FundSlice>();
  for (const row of rows) {
    const amount = row.currentValue;
    if (amount === null) {
      continue;
    }
    const name = nameOf(row);
    const slice = byName.get(name) ?? { name, amount: 0, share: 0, funds: [] };
    slice.amount += amount;
    slice.funds.push({ key: row.holding.symbol, name: row.holding.symbol, amount, share: shareOf(amount) });
    byName.set(name, slice);
  }
  return [...byName.values()]
    .map((slice) => ({
      ...slice,
      share: shareOf(slice.amount),
      funds: slice.funds.sort((first, second) => (second.amount ?? 0) - (first.amount ?? 0)),
    }))
    .sort((first, second) => second.amount - first.amount);
}
