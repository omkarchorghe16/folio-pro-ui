import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AI_PANEL_GROUPS } from '../../core/admin/ai-panels';
import { AdminMetricsPageComponent } from './admin-metrics-page.component';

describe('AdminMetricsPageComponent', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [AdminMetricsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(AdminMetricsPageComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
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

  it('shows the panels of the range that is chosen', () => {
    const { fixture, page } = render();
    const week = [...page.querySelectorAll<HTMLButtonElement>('.range-button')].find((button) => button.textContent?.includes('7 days'))!;
    week.click();
    fixture.detectChanges();

    expect(week.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector<HTMLIFrameElement>('.ai-panel iframe')!.src).toContain('from=now-7d');
    expect(page.querySelector<HTMLAnchorElement>('.ai-panel figcaption a')!.href).toContain('viewPanel=panel-2');
  });

  it('keeps the links to the SLO dashboard and its objectives', () => {
    const { page } = render();

    expect(page.textContent).toContain('Availability');
    expect(page.querySelectorAll('.range-link').length).toBe(4);
  });
});
