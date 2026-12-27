import { HoldingFacts } from '../../../core/portfolio/holding-facts.service';
import { HoldingRow } from '../../dashboard/holding-calculations';

/** A holding with a current value. Shares are percent of the country's stocks and ETFs. */
export interface ValuedHolding {
  symbol: string;
  name: string;
  isEtf: boolean;
  sector: string;
  types: readonly string[];
  value: number;
  share: number;
  profit: number;
  profitPercent: number | null;
}

/** Largest first. Holdings without a quantity or a price are left out. */
export function valuedHoldings(rows: readonly HoldingRow[], etfTypes: ReadonlyMap<string, readonly string[]>): ValuedHolding[] {
  const total = rows.reduce((sum, row) => sum + (row.currentValue ?? 0), 0);
  return rows
    .flatMap(({ holding, currentValue, profit, profitPercent }) =>
      currentValue
        ? [
            {
              symbol: holding.symbol,
              name: holding.name,
              isEtf: holding.assetType === 'ETF',
              sector: holding.sector?.trim() || 'No sector',
              types: etfTypes.get(holding.symbol) ?? [],
              value: currentValue,
              share: (currentValue / total) * 100,
              profit: profit ?? 0,
              profitPercent,
            },
          ]
        : [],
    )
    .sort((first, second) => second.value - first.value);
}

export interface Group {
  name: string;
  value: number;
  share: number;
  symbols: string[];
}

/** Largest first. */
export function groupHoldings(holdings: readonly ValuedHolding[], nameOf: (holding: ValuedHolding) => string): Group[] {
  const groups = new Map<string, Group>();
  for (const holding of holdings) {
    const name = nameOf(holding);
    const group = groups.get(name) ?? { name, value: 0, share: 0, symbols: [] };
    group.value += holding.value;
    group.share += holding.share;
    group.symbols.push(holding.symbol);
    groups.set(name, group);
  }
  return [...groups.values()].sort((first, second) => second.value - first.value);
}

interface Theme {
  name: string;
  words: RegExp;
  isTechnology?: boolean;
}

/** The first match wins, so the narrow themes come before the wide ones. */
const THEMES: readonly Theme[] = [
  { name: 'Chips and memory', words: /semi.?con|semi chip|\bchips?\b|\bmemory\b/i, isTechnology: true },
  { name: 'AI, robotics and quantum', words: /robot|quantum|artificial intelligence|\bAI\b/i, isTechnology: true },
  { name: 'Nuclear and energy', words: /nuclear|uranium|energy|\boil\b|power|utilit/i },
  { name: 'Defence and aerospace', words: /defen[cs]e|aerospace/i },
  { name: 'Health and biotech', words: /bio.?tech|health|pharma|medical/i },
  { name: 'Metals and commodities', words: /\bgold\b|silver|commodit|metals?\b|basic materials|mining/i },
  { name: 'Banks and finance', words: /bank|financ|insurance|fintech/i },
  { name: 'Transport and travel', words: /rail|transport|travel|airline/i },
  { name: 'Software and internet', words: /technolog|software|cloud|internet|cyber|communication|\bIT\b/i, isTechnology: true },
  { name: 'Consumer', words: /consumer|retail|fmcg/i },
  { name: 'Property', words: /real estate|realty|reit/i },
  { name: 'Broad market', words: /s&p 500|total .*market|nifty|sensex|nasdaq 100|(large|mid|small) cap/i },
];

const WIDE_TECHNOLOGY = 'Software and internet';

/** What a holding depends on, read from its sector first, then its ETF types, then its name. */
export function themeOf({ sector, types, name }: Pick<ValuedHolding, 'sector' | 'types' | 'name'>): string {
  const found = [sector, types.join(', '), name].flatMap((text) => THEMES.find(({ words }) => words.test(text)) ?? []);
  // "Technology" says little, so a narrower technology theme further on is the better answer.
  const narrow =
    found[0]?.name === WIDE_TECHNOLOGY ? found.find((theme) => theme.isTechnology && theme.name !== WIDE_TECHNOLOGY) : undefined;
  return (narrow ?? found[0])?.name ?? 'Other';
}

/** The technology themes tend to rise and fall together, so their sum matters more than each of them. */
export function technologyShare(themes: readonly Group[]): number {
  const names = new Set(THEMES.filter(({ isTechnology }) => isTechnology).map(({ name }) => name));
  return themes.filter(({ name }) => names.has(name)).reduce((sum, { share }) => sum + share, 0);
}

/** A beta beyond this comes from too little price history, as with a new ETF. */
const BETA_LIMIT = 5;

export interface MarketRisk {
  /** Null when no holding has a usable beta. */
  beta: number | null;
  /** Percent of the value the beta covers. */
  covered: number;
  leftOut: string[];
}

/** The beta of the whole, each holding counted by its value. */
export function marketRisk(holdings: readonly ValuedHolding[], facts: ReadonlyMap<string, HoldingFacts>): MarketRisk {
  const betaOf = ({ symbol }: ValuedHolding): number | null => {
    const beta = facts.get(symbol)?.beta ?? null;
    return beta !== null && Math.abs(beta) <= BETA_LIMIT ? beta : null;
  };
  const usable = holdings.filter((holding) => betaOf(holding) !== null);
  const covered = usable.reduce((sum, { share }) => sum + share, 0);
  return {
    beta: covered ? usable.reduce((sum, holding) => sum + betaOf(holding)! * holding.share, 0) / covered : null,
    covered,
    leftOut: holdings.filter((holding) => betaOf(holding) === null).map(({ symbol }) => symbol),
  };
}

/** Where a price sits between the 52-week low (0) and high (100); null when the range is not known. */
export function rangePercent(price: number | null, facts: HoldingFacts | undefined): number | null {
  if (!price || !facts?.week52High || !facts.week52Low || facts.week52High <= facts.week52Low) {
    return null;
  }
  const percent = ((price - facts.week52Low) / (facts.week52High - facts.week52Low)) * 100;
  return Math.min(100, Math.max(0, percent));
}

export interface Tile<T> {
  item: T;
  /** Percent of the map's width or height. */
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Boxes whose areas match the values (largest first), kept close to square. `aspect` is the map's width by its height. */
export function layOutMap<T extends { value: number }>(items: readonly T[], aspect: number): Tile<T>[] {
  const total = items.reduce((sum, { value }) => sum + value, 0);
  const tiles: Tile<T>[] = [];
  let area = { left: 0, top: 0, width: aspect, height: 1 };
  let rest = items.map((item) => ({ item, size: (item.value / total) * aspect }));
  const worst = (row: { size: number }[], side: number): number => {
    const sum = row.reduce((all, { size }) => all + size, 0);
    return Math.max(...row.map(({ size }) => Math.max((side * side * size) / (sum * sum), (sum * sum) / (side * side * size))));
  };
  while (rest.length) {
    const side = Math.min(area.width, area.height);
    let count = 1;
    while (count < rest.length && worst(rest.slice(0, count + 1), side) <= worst(rest.slice(0, count), side)) {
      count++;
    }
    const row = rest.slice(0, count);
    const depth = row.reduce((sum, { size }) => sum + size, 0) / side;
    const isColumn = area.width >= area.height;
    let offset = 0;
    for (const { item, size } of row) {
      const length = size / depth;
      const box = isColumn
        ? { left: area.left, top: area.top + offset, width: depth, height: length }
        : { left: area.left + offset, top: area.top, width: length, height: depth };
      tiles.push({
        item,
        left: (box.left / aspect) * 100,
        top: box.top * 100,
        width: (box.width / aspect) * 100,
        height: box.height * 100,
      });
      offset += length;
    }
    area = isColumn
      ? { ...area, left: area.left + depth, width: area.width - depth }
      : { ...area, top: area.top + depth, height: area.height - depth };
    rest = rest.slice(count);
  }
  return tiles;
}
