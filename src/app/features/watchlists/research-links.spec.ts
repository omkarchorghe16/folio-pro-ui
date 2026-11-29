import { researchSites, researchUrl, websiteUrl } from './research-links';

describe('research links', () => {
  it('offers ETF Screen instead of Finology for an India ETF', () => {
    expect(researchSites('India', true).map((site) => site.label)).toContain('ETF');
    expect(researchSites('India', false).map((site) => site.label)).toContain('FIN');
    expect(researchSites('US', false).map((site) => site.label)).toContain('Yahoo');
  });

  it('encodes the symbol, drops the exchange suffix and leaves out a name equal to the symbol', () => {
    const site = { label: 'X', name: 'X', urlTemplate: 'https://example.test/{symbol}?q=a+{name}+b', tone: '' };

    expect(researchUrl('India', site, { symbol: 'M&M.NS', name: 'M&M' })).toBe('https://example.test/M%26M?q=a+b');
    expect(researchUrl('US', site, { symbol: 'nvda', name: 'NVIDIA  Corp' }))
      .toBe('https://example.test/NVDA?q=a+NVIDIA%20Corp+b');
  });

  it('accepts web addresses only', () => {
    expect(websiteUrl('apple.com')).toBe('https://apple.com/');
    expect(websiteUrl('javascript:alert(1)')).toBeNull();
    expect(websiteUrl('—')).toBeNull();
  });
});
