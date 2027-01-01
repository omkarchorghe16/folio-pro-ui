import { EtfHoldings } from '../../core/market/etf-holdings.service';
import { StockHolding } from '../../core/portfolio/stock-holdings.models';
import { etfCategory, notCompaniesName } from './etf-category';
import { splitEtfs } from './etf-split';
import { priceTimes, toHoldingRow } from './holding-calculations';
import { allocateBySector } from './sector-allocation-calculations';
import { standardSector } from './sector-names';
import { sectorPartsOf } from './sector-parts';

const row = (symbol: string, assetType: 'STOCK' | 'ETF', sector: string | null = null, name = symbol, asOf: string | null = null) =>
  toHoldingRow(
    { id: 1, symbol, name, assetType, quantity: 1, averageCost: 100, sector } as StockHolding,
    asOf ? { symbol, price: 1, dayChangePercent: null, asOf, asOfTime: Date.parse(asOf) } : undefined,
  );
const etf = (symbol: string, companies: EtfHoldings['companies']): EtfHoldings => ({ symbol, status: 'READY', companies });

describe('what is inside ETFs', () => {
  const splits = splitEtfs([
    etf('MIX', [
      { name: 'Big Chips', ids: [], weightPercent: 20, sector: 'Semiconductors', marketCap: 50e9 },
      { name: 'Foreign Robots', ids: [], weightPercent: 10, sector: 'Industrials', size: 'MID' },
      { name: 'Nobody Knows', ids: [], weightPercent: 10 },
      { name: 'Some Ultra Short Duration', ids: [], weightPercent: 30 },
    ]),
    etf('EMPTY', []),
  ]);

  it('spreads an ETF over the sizes and sectors of its companies, without its cash', () => {
    expect([...splits.keys()]).toEqual(['MIX']);
    expect([...splits.get('MIX')!.sizes]).toEqual([
      ['LARGE', 50],
      ['MID', 25],
      [null, 25],
    ]);
    expect([...splits.get('MIX')!.sectors]).toEqual([
      ['Technology', 50],
      ['Industrials', 25],
      [null, 25],
    ]);
  });

  it('adds the ETFs to the sectors of the own stocks', () => {
    const rows = [
      row('MIX', 'ETF', 'Robotics'),
      row('CHIP', 'STOCK', 'Semiconductors'),
      row('GOLD', 'ETF', 'Commodity', 'Sample Gold Shares'),
      row('NEW', 'ETF', 'Photonic Optical'),
      row('NONE', 'STOCK'),
    ];
    const sources = { etfSplits: splits, etfTypes: new Map() };
    const amounts = (market: 'US' | 'India') =>
      allocateBySector(rows, 'invested', (one) => sectorPartsOf(market, one, sources)).slices.map(({ name, amount }) => [name, amount]);

    expect(amounts('US')).toEqual([
      ['Technology', 250],
      ['Sector not known', 125],
      ['Gold & commodities', 100],
      ['Industrials', 25],
    ]);
    expect(amounts('India').map(([name]) => name)).toEqual([
      'Robotics',
      'Semiconductors',
      'Commodity',
      'Photonic Optical',
      'Sector not known',
    ]);
  });

  it('brings the words of every provider back to one list of sectors', () => {
    const expected: Record<string, string | null> = {
      Communications: 'Technology',
      'Communication Services': 'Communication services',
      Biotechnology: 'Healthcare',
      'Auto - Manufacturers': 'Consumer goods & retail',
      'Robotics & Automation': 'Technology',
      'Consumer Defensive': 'Consumer staples',
      'Aerospace & Defense': 'Industrials',
      'Financial Services': 'Financials',
      'Metals & Mining': 'Materials',
      'Electrical Equipment': 'Industrials',
      ETF: null,
    };
    for (const [word, sector] of Object.entries(expected)) {
      expect(standardSector(word), word).toBe(sector);
    }
    expect(standardSector(null)).toBeNull();
  });
});

describe('ETF categories', () => {
  it('uses the types first, then the saved sector, then the name', () => {
    expect(etfCategory({ name: 'X', sector: 'Rare Earth Materials' }, ['Uranium / Nuclear'])).toBe('Energy & power ETFs');
    expect(etfCategory({ name: 'X', sector: 'Quantum' }, [])).toBe('Technology ETFs');
    expect(etfCategory({ name: 'Sample U.S. Power Infrastructure ETF', sector: 'ETF' }, [])).toBe('Energy & power ETFs');
    expect(etfCategory({ name: 'Sample ETF' }, [])).toBe('Other ETFs');
  });

  it('knows the types of both countries', () => {
    const expected: Record<string, string> = {
      'Nasdaq 100': 'Whole-market ETFs',
      'Nifty 50': 'Whole-market ETFs',
      'Gold & Silver Miners': 'Mining & materials ETFs',
      Silver: 'Gold & commodity ETFs',
      'Government Bonds (G-Sec / Gilt)': 'Bond & cash ETFs',
      'Healthcare / Pharma / Hospitals': 'Healthcare ETFs',
      'Infrastructure / Data Centers': 'Industry & defence ETFs',
      'PSU Banks': 'Financial ETFs',
      'Low Volatility': 'Strategy ETFs',
      India: 'International ETFs',
    };
    for (const [type, category] of Object.entries(expected)) {
      expect(etfCategory({ name: '' }, [type]), type).toBe(category);
    }
    expect(notCompaniesName({ name: '' }, ['Gold & Silver Miners'])).toBeNull();
    expect(notCompaniesName({ name: '' }, ['Bitcoin (Spot)'])).toBe('Crypto');
  });
});

describe('the time of the prices', () => {
  it('is the newest one, and names what is more than a day older', () => {
    const rows = [
      row('A', 'STOCK', null, 'A', '2026-12-31T20:00:00Z'),
      row('B', 'STOCK', null, 'B', '2026-12-31T19:00:00Z'),
      row('C', 'STOCK', null, 'C', '2026-12-28T20:00:00Z'),
      row('D', 'STOCK'),
    ];

    expect(priceTimes(rows)).toEqual({ newest: '2026-12-31T20:00:00Z', older: ['C (2026-12-28T20:00:00Z)'] });
    expect(priceTimes([row('D', 'STOCK')])).toBeNull();
  });
});
