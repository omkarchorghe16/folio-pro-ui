import { TestBed } from '@angular/core/testing';
import { StockRow } from '../../../core/sectors/sector-research.models';
import { StockTableComponent } from './stock-table.component';

const row = (name: string, capSize: StockRow['capSize'], weightPercent: number | null): StockRow => ({
  name,
  symbol: name.toUpperCase(),
  capSize,
  sector: 'Banks',
  weightPercent,
  marketCap: '$1B',
  peRatio: '10',
  returnOnEquity: '',
  revenueGrowth: '5%',
  dividendYield: '1%',
});

describe('StockTableComponent', () => {
  it('groups by size, puts the largest weight first and shows a dash for what is missing', () => {
    const fixture = TestBed.createComponent(StockTableComponent);
    fixture.componentRef.setInput('rows', [
      row('Small', 'SMALL', 1),
      row('Second', 'LARGE', 10),
      row('First', 'LARGE', 20.5),
      row('Unsized', '', null),
    ]);
    fixture.componentRef.setInput('weightOf', 'ETF');
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const text = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();

    expect([...page.querySelectorAll('.size-row')].map(text)).toEqual([
      'Large cap · 2 stocks · 30.5% of the ETF',
      'Small cap · 1 stock · 1% of the ETF',
      'Size not known · 1 stock',
    ]);
    const names = [...page.querySelectorAll('tbody th[scope="row"]')].map(text);
    expect(names).toEqual(['FirstFIRST', 'SecondSECOND', 'SmallSMALL', 'UnsizedUNSIZED']);
    expect(text(page.querySelector('tbody tr:not(.size-row)')!)).toContain('—');
  });
});
