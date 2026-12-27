import { HoldingFacts } from '../../../core/portfolio/holding-facts.service';
import { StockHolding } from '../../../core/portfolio/stock-holdings.models';
import { toHoldingRow } from '../../dashboard/holding-calculations';
import { groupHoldings, layOutMap, marketRisk, rangePercent, technologyShare, themeOf, valuedHoldings } from './insight-calculations';

const row = (symbol: string, quantity: number | null, sector: string | null = null) =>
  toHoldingRow(
    { id: 1, symbol, name: symbol, assetType: 'STOCK', quantity, averageCost: 8, sector } as StockHolding,
    {
      price: 10,
    } as never,
  );
const facts = (changes: Partial<HoldingFacts>): HoldingFacts => ({
  marketCap: null,
  beta: null,
  week52High: null,
  week52Low: null,
  ...changes,
});
const theme = (sector: string, types: string[] = [], name = '') => themeOf({ sector, types, name });

describe('portfolio insights', () => {
  it('gives each holding its share, largest first, and leaves out those without a value', () => {
    const holdings = valuedHoldings([row('A', 1), row('B', 3), row('C', null)], new Map([['B', ['Gold']]]));

    expect(holdings.map(({ symbol, share, profit }) => [symbol, share, profit])).toEqual([
      ['B', 75, 6],
      ['A', 25, 2],
    ]);
    expect(holdings[0].types).toEqual(['Gold']);
    expect(holdings[0].sector).toBe('No sector');
  });

  it('adds holdings up by group', () => {
    const holdings = valuedHoldings([row('A', 1, 'Banks'), row('B', 2, 'Software'), row('C', 2, 'Banks')], new Map());

    expect(groupHoldings(holdings, ({ sector }) => sector).map(({ name, share, symbols }) => [name, share, symbols.length])).toEqual([
      ['Banks', 60, 2],
      ['Software', 40, 1],
    ]);
  });

  it('finds the theme in the sector, the ETF types or the name', () => {
    expect(theme('Semiconductors & Chip Manufacturing')).toBe('Chips and memory');
    expect(theme('BioTechnology')).toBe('Health and biotech');
    expect(theme('Rare Earth Materials', [], 'Uranium and Nuclear ETF')).toBe('Nuclear and energy');
    expect(theme('No sector', ['S&P 500'])).toBe('Broad market');
    expect(theme('Technology', [], 'Example Semiconductor ETF')).toBe('Chips and memory');
    expect(theme('Technology')).toBe('Software and internet');
    expect(theme('No sector')).toBe('Other');
  });

  it('adds the technology themes together', () => {
    const groups = groupHoldings(
      valuedHoldings([row('A', 2, 'Software'), row('B', 1, 'Robotics'), row('C', 1, 'Banks')], new Map()),
      themeOf,
    );

    expect(technologyShare(groups)).toBe(75);
  });

  it('weighs beta by value and leaves out missing and unreliable ones', () => {
    const holdings = valuedHoldings([row('A', 3), row('B', 1), row('NEW', 4), row('NONE', 2)], new Map());
    const risk = marketRisk(
      holdings,
      new Map([
        ['A', facts({ beta: 1 })],
        ['B', facts({ beta: 3 })],
        ['NEW', facts({ beta: 9.99 })],
      ]),
    );

    expect(risk.beta).toBeCloseTo(1.5);
    expect(risk.covered).toBeCloseTo(40);
    expect(risk.leftOut).toEqual(['NEW', 'NONE']);
    expect(marketRisk(holdings, new Map()).beta).toBeNull();
  });

  it('places a price in its 52-week range and never outside it', () => {
    const range = facts({ week52Low: 50, week52High: 150 });

    expect([75, 200, 20].map((price) => rangePercent(price, range))).toEqual([25, 100, 0]);
    expect(rangePercent(75, facts({ week52High: 150 }))).toBeNull();
    expect(rangePercent(null, range)).toBeNull();
  });

  it('fills the whole map with boxes whose area is the value', () => {
    const items = [50, 20, 15, 10, 5].map((value) => ({ value }));
    const tiles = layOutMap(items, 2);

    expect(tiles.map(({ item }) => item)).toEqual(items);
    for (const { item, left, top, width, height } of tiles) {
      expect((width * height) / 100).toBeCloseTo(item.value);
      expect(left + width).toBeLessThanOrEqual(100.001);
      expect(top + height).toBeLessThanOrEqual(100.001);
    }
    expect(layOutMap([], 2)).toEqual([]);
  });
});
