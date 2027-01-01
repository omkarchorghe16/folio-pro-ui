import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AI_PANEL_GROUPS } from '../../core/admin/ai-panels';
import { AiUsage } from '../../core/admin/system-status.service';
import { AdminMetricsPageComponent } from './admin-metrics-page.component';

const usage: AiUsage = {
  checkedAt: '2026-12-22T10:00:00Z',
  range: '24h',
  prometheusAvailable: true,
  totals: { requests: 30, successRatio: 25 / 30, medianSeconds: 15, p95Seconds: 95, fallbacks: 3, modelFallbacks: null },
  providers: [
    { provider: 'GEMINI', requests: 20, successRatio: 0.8, rateLimited: 2, medianSeconds: 20, p95Seconds: 60, waitP95Seconds: 4 },
    { provider: 'GROQ', requests: 10, successRatio: 0.9, rateLimited: 0, medianSeconds: 5, p95Seconds: 10, waitP95Seconds: null },
  ],
  kinds: [{ type: 'mutual_fund', analyses: 20, answeredRatio: 1, p95Seconds: 30 }],
};

describe('AdminMetricsPageComponent', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [AdminMetricsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminMetricsPageComponent);
    fixture.detectChanges();
    return { fixture, http, page: fixture.nativeElement as HTMLElement };
  }

  function aiCall(http: HttpTestingController, range: string) {
    return http.expectOne((request) => request.url.endsWith('/api/v1/admin/system/ai') && request.params.get('range') === range);
  }

  it('shows every AI panel of the Grafana dashboard in the page, each with a title for screen readers', () => {
    const { page } = render();
    const frames = [...page.querySelectorAll<HTMLIFrameElement>('.ai-panel iframe')];

    expect(frames.length).toBe(AI_PANEL_GROUPS.flatMap((group) => group.panels).length);
    expect(frames.every((frame) => frame.title.length > 0)).toBe(true);
    expect(frames[0].src).toContain('/d-solo/folio-ai/');
    expect(frames[0].src).toContain('panelId=2');
    expect(frames[0].src).toContain('from=now-24h');
  });

  it('shows the top numbers and the tables from the accounts service', () => {
    const { fixture, http, page } = render();
    expect(page.textContent).toContain('Reading the numbers');
    aiCall(http, '24h').flush(usage);
    fixture.detectChanges();

    const values = [...page.querySelectorAll('.stat-card')].map(
      (card) => `${card.querySelector('.stat-label')!.textContent!.trim()} ${card.querySelector('.stat-value')!.textContent!.trim()}`,
    );
    expect(values).toContain('Median request time 15 s');
    expect(values).toContain('95th percentile 1 min 35 s');
    expect(values).toContain('Requests 30');
    expect(values).toContain('Gave an answer 83.3%');
    expect(values).toContain('Second provider needed 3');
    expect(values).toContain('Gemini backup model —');
    const rows = [...page.querySelectorAll('.ai-tables tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) => cell.textContent!.trim()).join(' | '),
    );
    expect(rows[0]).toBe('Gemini | 20 | 80.0% | 20 s | 1 min 00 s | 2 | 4 s');
    expect(rows[1]).toBe('Groq | 10 | 90.0% | 5 s | 10 s | 0 | —');
    expect(rows[2]).toBe('Mutual fund | 20 | 100.0% | 30 s');
    http.verify();
  });

  it('reads the numbers again and moves the panels when another range is chosen', () => {
    const { fixture, http, page } = render();
    aiCall(http, '24h').flush(usage);
    const week = [...page.querySelectorAll<HTMLButtonElement>('app-choice-toggle button')].find((button) =>
      button.textContent?.includes('7 days'),
    )!;
    week.click();
    fixture.detectChanges();
    aiCall(http, '7d').flush({ ...usage, range: '7d', providers: [], kinds: [] });
    fixture.detectChanges();

    expect(week.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector<HTMLIFrameElement>('.ai-panel iframe')!.src).toContain('from=now-7d');
    expect(page.querySelector<HTMLAnchorElement>('.ai-panel figcaption a')!.href).toContain('viewPanel=panel-2');
    expect(page.textContent).toContain('No AI analysis was written in this range');
    http.verify();
  });

  it('says so when Prometheus is not set, and when the accounts service fails', () => {
    const { fixture, http, page } = render();
    aiCall(http, '24h').flush({ ...usage, prometheusAvailable: false });
    fixture.detectChanges();
    expect(page.textContent).toContain('Prometheus is not set for the accounts service');

    [...page.querySelectorAll<HTMLButtonElement>('app-choice-toggle button')]
      .find((button) => button.textContent?.includes('6 hours'))!
      .click();
    fixture.detectChanges();
    aiCall(http, '6h').flush('boom', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not be read');
    expect(page.querySelectorAll('.ai-panel iframe').length).toBeGreaterThan(0);
    http.verify();
  });

  it('keeps the links to the SLO dashboard and its objectives', () => {
    const { http, page } = render();
    aiCall(http, '24h').flush(usage);

    expect(page.textContent).toContain('Availability');
    expect(page.querySelectorAll('.range-link').length).toBe(4);
  });
});
