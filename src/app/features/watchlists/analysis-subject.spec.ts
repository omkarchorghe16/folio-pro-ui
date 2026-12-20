import { analysisSubject, analysisSymbol } from './analysis-subject';

describe('analysisSubject', () => {
  it('spells a US ticker in capitals and an India ticker without .NS', () => {
    expect(analysisSymbol('US', { symbol: ' aapl ', name: 'Apple' })).toBe('AAPL');
    expect(analysisSymbol('India', { symbol: 'infy.ns', name: 'Infosys' })).toBe('INFY');
  });

  it('carries the sector and industry of the row', () => {
    const subject = analysisSubject('US', {
      symbol: 'aapl',
      name: 'Apple Inc.',
      sector: 'Technology',
      profileData: { industry: 'Hardware' },
    });
    expect(subject).toMatchObject({ market: 'US', symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology', industry: 'Hardware' });
  });
});
