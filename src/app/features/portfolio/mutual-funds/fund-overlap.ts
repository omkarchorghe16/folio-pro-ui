/** Companies held through more than one fund, or through a fund and directly as a stock. */
import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { FundPosition, FundSlice, displayName } from './fund-calculations';

/** Futures and options are left out: they are often the other side of the same shares, with a negative weight. */
const SHARE_INSTRUMENTS: readonly string[] = ['equity', 'foreign - equity'];

/** Companies the fund catalog still lists under the name they had before. */
const RENAMED: Readonly<Record<string, string>> = {
  zomato: 'eternal',
  'shriram transport finance company': 'shriram finance',
  'adani wilmar': 'awl agri business',
  'adani transmission': 'adani energy solutions',
  'ge t and d india': 'ge vernova t and d india',
};

export interface FundPair {
  key: string;
  first: string;
  second: string;
  /** Percent of the two funds that is the same: the smaller of the two weights of each common company, added up. */
  overlap: number;
  /** Largest common part first; `common` is the smaller of the two weights. */
  companies: { name: string; firstWeight: number; secondWeight: number; common: number }[];
}

/** A fund or ETF with the companies whose shares it holds, by a key that is the same in every one of them. */
export interface Basket {
  key: string;
  name: string;
  /** What the person holds of it is worth; null when that is not known. */
  amount: number | null;
  companies: ReadonlyMap<string, Company>;
}

/** Shares the person holds themselves. */
export interface OwnShares {
  companyKey: string;
  companyName: string;
  symbol: string;
  amount: number | null;
}

export interface Company {
  name: string;
  weight: number;
}

/** The two providers write names differently, and there is no common code to compare. */
export function companyKey(name: string): string {
  const key = name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/ (limited|ltd)$/, '')
    .replace(/\bco\b/g, 'company')
    .replace(/\bcorp\b/g, 'corporation');
  return RENAMED[key] ?? key;
}

export function isShare({ instrumentName }: MfFundDetail['holdings'][number]): boolean {
  return SHARE_INSTRUMENTS.includes(instrumentName?.trim().toLowerCase() ?? '');
}

/** The companies whose shares a fund holds, by key. */
function companiesOf(fund: MfFundDetail | null): Map<string, Company> {
  const companies = new Map<string, Company>();
  for (const holding of fund?.holdings ?? []) {
    const { companyName, weightPercent } = holding;
    if (!weightPercent || weightPercent < 0 || !isShare(holding)) {
      continue;
    }
    const key = companyKey(companyName);
    const known = companies.get(key);
    companies.set(key, { name: known?.name ?? companyName, weight: (known?.weight ?? 0) + weightPercent });
  }
  return companies;
}

/** One entry per fund, also when the person holds both its Direct and its Regular plan. */
function distinctFunds(positions: readonly FundPosition[]): FundPosition[] {
  return positions.filter((position, place) => positions.findIndex(({ schemeCode }) => schemeCode === position.schemeCode) === place);
}

/** Loaded funds without any shares in their published portfolio, such as debt funds. */
export function fundsWithoutShares(positions: readonly FundPosition[]): string[] {
  return distinctFunds(positions)
    .filter(({ fund }) => fund && !companiesOf(fund).size)
    .map(({ name }) => name);
}

/** Every two funds with a company in common, most alike first. */
export function fundPairs(positions: readonly FundPosition[]): FundPair[] {
  return basketPairs(distinctFunds(positions).map((position) => ({ ...toBasket(position), name: displayName({ name: position.name }) })));
}

function toBasket({ schemeCode, name, currentValue, fund }: FundPosition): Basket {
  return { key: schemeCode, name, amount: currentValue, companies: companiesOf(fund) };
}

/** Every two baskets with a company in common, most alike first. */
export function basketPairs(baskets: readonly Basket[]): FundPair[] {
  return baskets
    .flatMap((first, place) =>
      baskets.slice(place + 1).map((second) => {
        const companies = [...first.companies]
          .flatMap(([key, { name, weight }]) => {
            const other = second.companies.get(key);
            return other ? [{ name, firstWeight: weight, secondWeight: other.weight, common: Math.min(weight, other.weight) }] : [];
          })
          .sort((one, two) => two.common - one.common);
        return {
          key: `${first.key}-${second.key}`,
          first: first.name,
          second: second.name,
          overlap: companies.reduce((sum, company) => sum + company.common, 0),
          companies,
        };
      }),
    )
    .filter(({ companies }) => companies.length)
    .sort((one, two) => two.overlap - one.overlap);
}

/**
 * Companies reached in at least two ways, largest amount first. Shares are percent of the mutual funds and the India stocks
 * together. ETFs are left out, because what India's ETFs hold is not known. A stock without an amount is listed without one.
 */
export function repeatedCompanies(positions: readonly FundPosition[], stocks: readonly HoldingRow[]): FundSlice[] {
  const direct = stocks
    .filter(({ holding }) => holding.assetType === 'STOCK')
    .map(({ holding, currentValue }) => ({
      companyKey: companyKey(holding.name),
      companyName: holding.name,
      symbol: holding.symbol,
      amount: currentValue,
    }));
  return companiesHeldTwice(positions.map(toBasket), direct);
}

/** The same for any baskets. Shares are percent of the baskets and the own shares together. */
export function companiesHeldTwice(baskets: readonly Basket[], own: readonly OwnShares[]): FundSlice[] {
  const total = [...baskets, ...own].reduce((sum, { amount }) => sum + (amount ?? 0), 0);
  const shareOf = (amount: number): number => (total ? (amount / total) * 100 : 0);
  const byCompany = new Map<string, { name: string; ways: Map<string, FundSlice['funds'][number]> }>();
  const add = (key: string, company: string, way: string, name: string, amount: number | null): void => {
    const entry = byCompany.get(key) ?? { name: company, ways: new Map() };
    const known = entry.ways.get(way);
    const whole = known?.amount || amount ? (known?.amount ?? 0) + (amount ?? 0) : amount;
    entry.ways.set(way, { key: way, name, amount: whole, share: whole === null ? null : shareOf(whole) });
    byCompany.set(key, entry);
  };

  for (const { companyKey: key, companyName, symbol, amount } of own) {
    add(key, companyName, 'stock', `Your own shares (${symbol})`, amount);
  }
  for (const { key: way, name: basketName, amount, companies } of baskets) {
    for (const [key, { name, weight }] of companies) {
      add(key, name, way, basketName, amount === null ? null : (amount * weight) / 100);
    }
  }
  return [...byCompany.values()]
    .filter(({ ways }) => ways.size > 1)
    .map(({ name, ways }) => {
      const funds = [...ways.values()].sort((one, two) => (two.amount ?? 0) - (one.amount ?? 0));
      const amount = funds.reduce((sum, way) => sum + (way.amount ?? 0), 0);
      return { name, amount, share: shareOf(amount), funds };
    })
    .sort((one, two) => two.amount - one.amount);
}
