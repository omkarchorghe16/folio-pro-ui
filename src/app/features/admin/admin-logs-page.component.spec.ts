import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminLogsPageComponent } from './admin-logs-page.component';

describe('AdminLogsPageComponent', () => {
  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [AdminLogsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(AdminLogsPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('links to all logs, errors only and each app, opening in a new tab', () => {
    const page = render();
    const links = [...page.querySelectorAll<HTMLAnchorElement>('#group-logs ~ .action-grid a, section[aria-labelledby="group-logs"] a')];
    const hrefs = links.map((link) => decodeURIComponent(link.href));

    expect(page.textContent).toContain('Logs (Grafana)');
    expect(hrefs.some((href) => href.includes('/d/folio-logs?var-app=$__all') && href.includes('viewPanel=panel-2'))).toBe(true);
    expect(hrefs.some((href) => href.includes('var-app=folio-pro-api') && href.includes('viewPanel=panel-2'))).toBe(true);
    expect(hrefs.some((href) => href.includes('var-app=folio-market-feed-svc') && !href.includes('viewPanel'))).toBe(true);
    expect(links.every((link) => link.target === '_blank' && link.rel.includes('noopener'))).toBe(true);
    expect(page.textContent).toContain('bash scripts/folio-pro.sh logs k8s errors');
  });

  it('searches the logs of every app for a request ID', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const page = render();
    (page.querySelector('#log-search-input') as HTMLInputElement).value = 'req-42';
    page.querySelector<HTMLFormElement>('.log-search')!.dispatchEvent(new Event('submit'));

    expect(decodeURIComponent(open.mock.calls[0][0] as string)).toContain('var-search=req-42');
    open.mockRestore();
  });
});
