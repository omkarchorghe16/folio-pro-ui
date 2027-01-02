import { FUND_GROUP, RESEARCH_GROUPS, fundResearchUrl, linkSwitch, researchGroup, researchUrl, websiteUrl } from './research-links';

const researchSites = (market: 'US' | 'India', isEtf: boolean) => researchGroup(market, isEtf).sites;

describe('research links', () => {
  it('opens a fund by its Groww page name or its ISIN, and leaves out a website whose id is missing', () => {
    const urls = (slug: string | null, isin: string | null) => FUND_GROUP.sites.map((site) => fundResearchUrl(site, { slug, isin }));

    expect(urls('axis-elss-tax-saver-direct-growth', 'INF846K01EW2')).toEqual([
      'https://groww.in/mutual-funds/axis-elss-tax-saver-direct-growth',
      'https://coin.zerodha.com/mf/fund/INF846K01EW2',
      'https://www.5paisa.com/mutual-funds/axis-elss-tax-saver-direct-growth',
      'https://cleartax.in/mutual-funds/fund/axis-elss-tax-saver-direct-growth/INF846K01EW2',
    ]);
    expect(urls(null, 'INF846K01EW2')).toEqual([null, 'https://coin.zerodha.com/mf/fund/INF846K01EW2', null, null]);
  });

  it('has the switches that folio-accounts-api saves (V21, V22)', () => {
    expect(RESEARCH_GROUPS.flatMap((group) => group.sites.map((site) => linkSwitch(group, site)))).toEqual([
      'link-us-yahoo-finance',
      'link-us-tradingview',
      'link-us-finviz',
      'link-us-google-finance',
      'link-us-google-images',
      'link-india-stock-tradingview',
      'link-india-stock-screener',
      'link-india-stock-finology',
      'link-india-stock-google-images',
      'link-us-etf-yahoo-finance',
      'link-us-etf-tradingview',
      'link-us-etf-finviz',
      'link-us-etf-google-finance',
      'link-us-etf-google-images',
      'link-india-etf-tradingview',
      'link-india-etf-screener',
      'link-india-etf-etf-screen',
      'link-india-etf-zerodha',
      'link-india-etf-google-images',
      'link-fund-groww',
      'link-fund-zerodha',
      'link-fund-5paisa',
      'link-fund-cleartax',
      'link-ipo-us-google',
      'link-ipo-india-google',
    ]);
  });

  it('offers ETF Screen instead of Finology for an India ETF', () => {
    expect(researchSites('India', true).map((site) => site.name)).toContain('ETF Screen');
    expect(researchSites('India', true).map((site) => site.name)).not.toContain('Finology');
    expect(researchSites('India', false).map((site) => site.name)).toContain('Finology');
    expect(researchSites('US', false).map((site) => site.name)).toContain('Yahoo Finance');
  });

  it('adds Zerodha to an India ETF only', () => {
    const etf = researchSites('India', true);

    expect(etf.map((site) => site.name)).toEqual(['TradingView', 'Screener', 'ETF Screen', 'Zerodha', 'Google image search']);
    expect(researchUrl('India', etf[3], { symbol: 'INTERNET.NS', name: 'Internet ETF' })).toBe(
      'https://zerodha.com/markets/etf/NSE/INTERNET',
    );
    expect(researchSites('India', false).map((site) => site.name)).not.toContain('Zerodha');
    expect(researchSites('US', false).map((site) => site.name)).not.toContain('Zerodha');
  });

  it('gives every site its own saved icon, so a button needs no text', () => {
    const sites = [...researchSites('US', false), ...researchSites('India', false), ...researchSites('India', true)];

    expect(sites.every((site) => /^site-icons\/[a-z-]+\.png$/.test(site.icon))).toBe(true);
    expect(new Set(researchSites('US', false).map((site) => site.icon)).size).toBe(5);
    expect(new Set(researchSites('India', true).map((site) => site.icon)).size).toBe(5);
  });

  it('encodes the symbol, drops the exchange suffix and leaves out a name equal to the symbol', () => {
    const site = { id: 'x', name: 'X', urlTemplate: 'https://example.test/{symbol}?q=a+{name}+b', icon: 'site-icons/x.png' };

    expect(researchUrl('India', site, { symbol: 'M&M.NS', name: 'M&M' })).toBe('https://example.test/M%26M?q=a+b');
    expect(researchUrl('US', site, { symbol: 'nvda', name: 'NVIDIA  Corp' })).toBe('https://example.test/NVDA?q=a+NVIDIA%20Corp+b');
  });

  it('opens a company that is only on BSE there, and any other India stock on NSE', () => {
    const [tradingView] = researchSites('India', false);

    expect(researchUrl('India', tradingView, { symbol: 'COSMOFE' }, 'BSE')).toBe('https://in.tradingview.com/symbols/BSE-COSMOFE/');
    expect(researchUrl('India', tradingView, { symbol: 'TCS' })).toBe('https://in.tradingview.com/symbols/NSE-TCS/');
  });

  it('builds US links without guessing the exchange where the site can find it', () => {
    const [, tradingView, , googleFinance] = researchSites('US', true);
    const spy = { symbol: 'SPY' };

    expect(researchUrl('US', tradingView, spy)).toBe('https://www.tradingview.com/symbols/SPY/');
    expect(researchUrl('US', googleFinance, spy, 'NYSE Arca')).toContain('/quote/SPY:NYSEARCA');
    expect(researchUrl('US', googleFinance, spy, 'IEX')).toContain('/quote/SPY:NASDAQ');
    expect(researchUrl('US', googleFinance, spy)).toContain('/quote/SPY:NASDAQ');
  });

  it('accepts web addresses only', () => {
    expect(websiteUrl('apple.com')).toBe('https://apple.com/');
    expect(websiteUrl('javascript:alert(1)')).toBeNull();
    expect(websiteUrl('—')).toBeNull();
  });
});
