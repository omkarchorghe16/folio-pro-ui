import { isEtf, usListings } from './etf-symbols';

const NONE = { india: new Set<string>(), us: new Set<string>() };

describe('isEtf', () => {
  it('knows US ETFs from the directory or the asset type', () => {
    expect(isEtf('US', { symbol: 'spy', name: 'SPDR' }, { ...NONE, us: new Set(['SPY']) })).toBe(true);
    expect(isEtf('US', { symbol: 'XYZ', name: 'X', assetType: 'etf' }, NONE)).toBe(true);
    expect(isEtf('US', { symbol: 'AAPL', name: 'Apple', assetType: 'Stock' }, NONE)).toBe(false);
  });

  it('knows India ETFs from the NSE list, the asset type or an ETF-style ticker, ignoring .NS', () => {
    expect(isEtf('India', { symbol: 'GOLDBEES.NS', name: 'x' }, { ...NONE, india: new Set(['GOLDBEES']) })).toBe(true);
    expect(isEtf('India', { symbol: 'ABC', name: 'x', assetType: 'ETF' }, NONE)).toBe(true);
    expect(isEtf('India', { symbol: 'NIFTYBEES', name: 'x' }, NONE)).toBe(true);
    expect(isEtf('India', { symbol: 'AXISBNKETF', name: 'x' }, NONE)).toBe(true);
    expect(isEtf('India', { symbol: 'SETFGOLD', name: 'x' }, NONE)).toBe(true);
  });

  it('does not take a stock whose name only contains ETF for an ETF', () => {
    expect(isEtf('India', { symbol: 'JETFREIGHT', name: 'x' }, NONE)).toBe(false);
    expect(isEtf('India', { symbol: 'RELIANCE', name: 'x' }, NONE)).toBe(false);
  });
});

describe('usListings', () => {
  it('keeps both spellings of a share class and maps tickers to their exchange', () => {
    const { etfs, exchanges } = usListings([
      { symbol: 'BRK.B', name: 'Berkshire', type: 'EQUITY', exchange: 'NYSE' },
      { symbol: 'spy', name: 'SPDR', type: 'ETF', exchange: 'NYSE Arca' },
      { symbol: 'NOEX', name: 'No exchange', type: 'EQUITY', exchange: null },
    ]);
    expect([...etfs]).toEqual(['SPY']);
    expect(exchanges.get('BRK.B')).toBe('NYSE');
    expect(exchanges.get('BRK-B')).toBe('NYSE');
    expect(exchanges.get('SPY')).toBe('NYSE Arca');
    expect(exchanges.has('NOEX')).toBe(false);
  });
});
