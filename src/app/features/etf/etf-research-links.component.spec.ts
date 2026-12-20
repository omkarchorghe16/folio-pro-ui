import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { EtfResearchLinksComponent } from './etf-research-links.component';

describe('EtfResearchLinksComponent', () => {
  const search = vi.fn();
  let fixture: ComponentFixture<EtfResearchLinksComponent>;

  async function render(market: 'US' | 'India', symbol: string): Promise<HTMLAnchorElement[]> {
    TestBed.configureTestingModule({
      imports: [EtfResearchLinksComponent],
      providers: [{ provide: UsSymbolsService, useValue: { search } }],
    });
    fixture = TestBed.createComponent(EtfResearchLinksComponent);
    fixture.componentRef.setInput('market', market);
    fixture.componentRef.setInput('symbol', symbol);
    fixture.detectChanges();
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')];
  }

  const hrefs = (links: HTMLAnchorElement[]) => links.map((link) => link.getAttribute('href'));

  beforeEach(() => vi.clearAllMocks());

  it('links a US ETF with its listing exchange', async () => {
    search.mockReturnValue(
      of([
        { symbol: 'SPYG', name: 'Growth', type: 'ETF', exchange: 'NASDAQ' },
        { symbol: 'SPY', name: 'S&P 500', type: 'ETF', exchange: 'NYSE Arca' },
      ]),
    );

    const links = await render('US', 'SPY');

    expect(links.map((link) => link.title)).toEqual(['Yahoo Finance', 'TradingView', 'Finviz', 'Google Finance', 'Google image search']);
    expect(hrefs(links)).toContain('https://www.tradingview.com/symbols/SPY/');
    expect(hrefs(links)).toContain('https://www.google.com/finance/beta/quote/SPY:NYSEARCA');
  });

  it('still links a US ETF when the exchange cannot be looked up', async () => {
    search.mockReturnValue(throwError(() => new Error('down')));

    expect(hrefs(await render('US', 'QQQ'))).toContain('https://www.google.com/finance/beta/quote/QQQ:NASDAQ');
  });

  it('offers the India ETF sites without a lookup', async () => {
    const links = await render('India', 'NIFTYBEES.NS');

    expect(links.map((link) => link.title)).toEqual(['TradingView', 'Screener', 'ETF Screen', 'Zerodha', 'Google image search']);
    expect(hrefs(links)).toContain('https://zerodha.com/markets/etf/NSE/NIFTYBEES');
    expect(search).not.toHaveBeenCalled();
  });
});
