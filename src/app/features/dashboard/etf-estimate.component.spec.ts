import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EtfSplitEstimate, EtfSplitService } from '../../core/etf/etf-split.service';
import { EtfEstimateComponent } from './etf-estimate.component';
import { EtfEstimates } from './etf-estimates';
import { HoldingFactsStore } from './holding-facts-store';

const estimate = (symbol: string, generatedAt: string): EtfSplitEstimate => ({
  symbol,
  source: 'SPLIT',
  generatedAt,
  sizes: [{ name: 'LARGE', percent: 100 }],
  sectors: [{ name: 'Technology', percent: 100 }],
});

describe('EtfEstimateComponent', () => {
  const unreported = signal([
    { symbol: 'NEW', name: 'New ETF' },
    { symbol: 'OLD', name: 'Old ETF' },
  ]);
  const service = { getSaved: vi.fn(), estimate: vi.fn() };

  function open() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        EtfEstimates,
        { provide: EtfSplitService, useValue: service },
        { provide: HoldingFactsStore, useValue: { of: () => ({ unreportedEtfs: unreported }) } },
      ],
    });
    const fixture = TestBed.createComponent(EtfEstimateComponent);
    fixture.componentRef.setInput('market', 'US');
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    return { fixture, page, estimates: TestBed.inject(EtfEstimates) };
  }

  it('asks only for ETFs without an estimate, and not again on the same day', () => {
    service.getSaved.mockReturnValue(of([estimate('OLD', '2026-01-02T10:00:00Z')]));
    service.estimate.mockReturnValue(of([estimate('NEW', new Date().toISOString()), estimate('OLD', new Date().toISOString())]));
    const { fixture, page, estimates } = open();
    estimates.load('US', ['NEW', 'OLD']);
    fixture.detectChanges();
    expect(page.textContent).toContain('hold: NEW.');

    page.querySelector('button')!.click();
    fixture.detectChanges();

    expect(service.estimate).toHaveBeenCalledWith('US', [{ symbol: 'NEW', name: 'New ETF' }]);
    expect(page.textContent).toContain('not reported: NEW, OLD.');
    expect(page.querySelector('button')!.disabled).toBe(true);
    expect(estimates.of('US').splits().get('NEW')?.sizes.get('LARGE')).toBe(100);
  });

  it('names what the AI does not know, and says why it could not be asked', () => {
    service.estimate.mockReturnValueOnce(of([estimate('OLD', '2026-01-02T10:00:00Z')])).mockReturnValueOnce(throwError(() => new Error()));
    const { fixture, page } = open();
    page.querySelector('button')!.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('does not know what these hold: NEW.');
    page.querySelector('button')!.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('could not be asked');
  });
});
