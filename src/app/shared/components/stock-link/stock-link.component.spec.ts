import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StockLinkComponent } from './stock-link.component';

@Component({
  imports: [StockLinkComponent],
  template: `
    <p id="us"><app-stock-link market="US" symbol=" aapl ">Apple</app-stock-link></p>
    <p id="india"><app-stock-link market="INDIA" symbol="NSE: RELIANCE">Reliance</app-stock-link></p>
    <p id="mixed"><app-stock-link market="India" symbol="infy">Infosys</app-stock-link></p>
    <p id="none"><app-stock-link market="US" symbol="">No ticker</app-stock-link></p>
    <p id="bad"><app-stock-link market="US" symbol="not a ticker!">Bad</app-stock-link></p>
    <p id="nomarket"><app-stock-link symbol="AAPL">Unknown market</app-stock-link></p>
  `,
})
class HostComponent {}

describe('StockLinkComponent', () => {
  let page: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  });

  const link = (id: string) => page.querySelector<HTMLAnchorElement>(`#${id} a`);

  it('opens the full analysis of the stock in another tab', () => {
    expect(link('us')!.getAttribute('href')).toBe('/stock/us/AAPL');
    expect(link('us')!.target).toBe('_blank');
    expect(link('us')!.rel).toBe('noopener');
    expect(link('us')!.textContent).toContain('Apple');
    expect(link('us')!.textContent).toContain('opens in a new tab');
  });

  it('spells the market of India in any way and drops an exchange prefix', () => {
    expect(link('india')!.getAttribute('href')).toBe('/stock/india/RELIANCE');
    expect(link('mixed')!.getAttribute('href')).toBe('/stock/india/INFY');
  });

  it('shows plain text when there is no ticker that can be opened', () => {
    for (const id of ['none', 'bad', 'nomarket']) {
      expect(link(id)).toBeNull();
    }
    expect(page.querySelector('#none')!.textContent).toContain('No ticker');
    expect(page.querySelector('#bad')!.textContent).toContain('Bad');
  });
});
