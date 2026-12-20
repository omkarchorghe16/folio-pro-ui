import { forgetMarkets, lastMarket, rememberMarket, rememberedMarket } from './market-memory';

describe('market memory', () => {
  beforeEach(() => sessionStorage.clear());

  it('starts from the fallback until a choice is made, then from the last choice of that page only', () => {
    expect(lastMarket('sectors', 'US', 'INDIA')).toBe('US');
    rememberMarket('sectors', 'INDIA');
    expect(rememberedMarket('sectors')).toBe('INDIA');
    expect(lastMarket('sectors', 'US', 'INDIA')).toBe('INDIA');
    expect(lastMarket('ipo', 'US', 'India')).toBe('US');
  });

  it('answers in the spelling of the page, whatever spelling was stored', () => {
    rememberMarket('ipo', 'India');
    expect(rememberedMarket('ipo')).toBe('INDIA');
    expect(lastMarket('ipo', 'US', 'India')).toBe('India');
    rememberMarket('ipo', 'US');
    expect(lastMarket('ipo', 'India', 'India')).toBe('US');
  });

  it('ignores a stored value it does not know, and forgets everything at sign out', () => {
    sessionStorage.setItem('folio-market:etfs', 'MARS');
    expect(rememberedMarket('etfs')).toBeNull();
    rememberMarket('sectors', 'INDIA');
    sessionStorage.setItem('folio-session', 'keep');
    forgetMarkets();
    expect(rememberedMarket('sectors')).toBeNull();
    expect(sessionStorage.getItem('folio-session')).toBe('keep');
  });
});
