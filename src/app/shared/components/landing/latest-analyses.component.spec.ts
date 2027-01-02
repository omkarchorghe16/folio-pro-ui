import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { LatestAnalysesService, LatestAnalysis } from '../../../core/ai/latest-analyses.service';
import { LatestAnalysesComponent } from './latest-analyses.component';

const analysis = (key: string, extra: Partial<LatestAnalysis> = {}): LatestAnalysis => ({
  kind: 'ETF',
  key,
  provider: 'GROQ',
  generatedAt: '2026-12-20T10:00:00Z',
  ...extra,
});

describe('LatestAnalysesComponent', () => {
  const listLatest = vi.fn();

  async function render() {
    TestBed.configureTestingModule({ providers: [{ provide: LatestAnalysesService, useValue: { listLatest } }] });
    const fixture = TestBed.createComponent(LatestAnalysesComponent);
    fixture.componentRef.setInput('area', 'ETFS');
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('titleOf', ({ key }: LatestAnalysis) => (key === 'GONE' ? null : key));
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('shows the verdict in words, leaves out what the page cannot open, and tells which was pressed', async () => {
    listLatest.mockReturnValue(
      of([analysis('GONE'), analysis('AAA', { attractiveness: 'HIGH', riskLevel: 'VERY_HIGH', summary: 'Short.' })]),
    );
    const { fixture, page } = await render();
    const opened = vi.fn();
    fixture.componentInstance.opened.subscribe(opened);

    const rows = [...page.querySelectorAll('button')];
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Attractiveness: High');
    expect(rows[0].textContent).toContain('Risk: Very high');
    rows[0].click();

    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ key: 'AAA' }));
  });

  it('says so when they cannot be loaded', async () => {
    listLatest.mockReturnValue(throwError(() => new Error('offline')));
    const { page } = await render();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('could not be loaded');
  });
});
