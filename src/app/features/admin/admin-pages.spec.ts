import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminActivityPageComponent } from './admin-activity-page.component';
import { AdminAccessPageComponent } from './admin-access-page.component';
import { AdminAdminsPageComponent } from './admin-admins-page.component';
import { AdminSitePageComponent } from './admin-site-page.component';
import { AdminLogsPageComponent } from './admin-logs-page.component';
import { API_COVERAGE, unusedEndpoints } from '../../core/admin/api-coverage';
import { endpointRows, readDecisions } from '../../core/admin/endpoint-rows';
import { AdminComponent } from './admin.component';
import { AdminDesignPageComponent } from './admin-design-page.component';
import { AdminEndpointsPageComponent } from './admin-endpoints-page.component';
import { AdminFeatureComparisonPageComponent } from './admin-feature-comparison-page.component';
import { FEATURE_PARITY } from '../../core/admin/feature-parity';
import { COLOR_TOKENS } from '../../core/admin/design-tokens';
import { AdminMetricsPageComponent } from './admin-metrics-page.component';
import { SLO_GROUPS, sloUrl } from '../../core/admin/slo-items';
import { AdminArchitecturePageComponent } from './admin-architecture-page.component';
import { IOS_TODO, WEB_TODO } from '../../core/admin/todo-items';

describe('Admin sub pages', () => {
  function render<T>(component: Type<T>): HTMLElement {
    TestBed.configureTestingModule({
      imports: [component],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('the Admin accounts page lists the admins and has the Add an admin button and a link back', () => {
    const page = render(AdminAdminsPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Admin accounts');
    expect(page.querySelector('button.add-admin-button')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Sign-in activity page shows the activity and has a link back', () => {
    const page = render(AdminActivityPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Sign-in activity');
    expect(page.textContent).toContain('Active sign-ins');
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Logs page holds the log dashboard links and has a link back', () => {
    const page = render(AdminLogsPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Logs and monitoring');
    expect(page.querySelector('.log-search')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Page access page shows the matrix and has a link back', () => {
    const page = render(AdminAccessPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Page access by role');
    expect(page.querySelector('app-admin-access table')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Website details page has the form and a link back', () => {
    const page = render(AdminSitePageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Website details');
    expect(page.querySelectorAll('form.site-form input, form.site-form textarea').length).toBe(9); // the eight details and the registration switch
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Admin page links to the sub pages instead of holding them', () => {
    const page = render(AdminComponent);
    const hrefs = [...page.querySelectorAll('a.page-link')].map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([
      '/admin/admins',
      '/admin/users',
      '/admin/activity',
      '/admin/logs',
      '/admin/status',
      '/admin/alerts',
      '/admin/jobs',
      '/admin/metrics',
      '/admin/ai-providers',
      '/admin/access',
      '/admin/links',
      '/admin/site',
      '/admin/install',
      '/admin/architecture',
      '/admin/design',
      '/admin/features',
      '/admin/endpoints',
    ]);
    expect(page.querySelector('section[aria-labelledby="group-logs"]')).toBeNull();
    expect(page.querySelector('app-admin-access')).toBeNull();
    expect(page.querySelector('form.add-admin')).toBeNull();
    expect(page.querySelector('app-admin-activity')).toBeNull();
  });

  it('asks in the app popup before it runs a job with side effects', () => {
    const page = render(AdminComponent);
    const http = TestBed.inject(HttpTestingController);
    const press = (selector: string) => {
      page.querySelector<HTMLButtonElement>(selector)!.click();
      TestBed.tick();
    };

    press('button[aria-label="Run now: Daily news digest"]');
    expect(page.querySelector('dialog')!.textContent).toContain('Run “Daily news digest” now?');
    http.expectNone('/api/digest/run');
    press('dialog .primary');
    http.expectOne('/api/digest/run');
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('shows when a check last ran, saves a new run and says so when that fails', async () => {
    const page = render(AdminComponent);
    const http = TestBed.inject(HttpTestingController);
    const saved = (request: { url: string; method: string }, method: string) =>
      request.url.includes('/api/v1/admin/checks') && request.method === method;
    const card = () => page.querySelector('button[aria-label$="News scheduler health check"]')!.closest('article')!;
    const lastRun = () => card().querySelector('.last-run')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(lastRun()).toBe('Last run—');
    http
      .expectOne((request) => saved(request, 'GET'))
      .flush([{ check: 'NEWS_SERVICE_HEALTH', lastRunAt: '2026-12-26T15:00:00Z', lastRunOk: false }]);
    TestBed.tick();
    expect(lastRun()).toMatch(/2026.*\(failed\)/);

    const run = () => {
      card().querySelector('button')!.click();
      http.expectOne('/api/digest/health').flush('OK');
    };
    run();
    const save = http.expectOne((request) => saved(request, 'PUT'));
    expect(save.request.url).toMatch(/NEWS_SERVICE_HEALTH$/);
    expect(save.request.body).toEqual({ passed: true });
    save.flush({ check: 'NEWS_SERVICE_HEALTH', lastRunAt: '2026-12-27T15:00:00Z', lastRunOk: true });
    TestBed.tick();
    expect(lastRun()).toMatch(/2026/);
    expect(lastRun()).not.toContain('failed');

    run();
    http.expectOne((request) => saved(request, 'PUT')).flush(null, { status: 503, statusText: 'away' });
    TestBed.tick();
    expect(page.querySelector('app-error-banner')!.textContent).toContain('could not be saved');
  });

  it('has a picture on every card', () => {
    const page = render(AdminComponent);
    for (const card of page.querySelectorAll('.page-link, .action-card')) {
      expect(card.querySelector('app-admin-icon path')!.getAttribute('d')).toBeTruthy();
    }
  });

  it('names the AI limits that are used up on the AI providers card, and works without the usage', () => {
    const page = render(AdminComponent);
    const card = page.querySelector('a[href="/admin/ai-providers"]')!;
    expect(card.querySelector('app-badge')).toBeNull();
    const model = { requests: 20, refused: 1 };
    TestBed.inject(HttpTestingController)
      .expectOne('/api/ai/providers/usage')
      .flush({
        dayStartedAt: '2026-01-05T08:00:00Z',
        resetsAt: '2026-01-06T08:00:00Z',
        providers: [
          {
            provider: 'GEMINI',
            appRequests: 20,
            appLimit: 50,
            models: [
              { ...model, model: 'gemini-a', limitReachedAt: '2026-01-05T18:00:00Z' },
              { ...model, model: 'gemini-b' },
            ],
          },
          { provider: 'GROQ', appRequests: 50, appLimit: 50, models: [] },
        ],
      });
    TestBed.tick();
    expect([...card.querySelectorAll('app-badge')].map((badge) => badge.textContent!.trim())).toEqual([
      'Daily limit exceeded: gemini-a',
      'App limit reached: GROQ',
    ]);
  });

  it('links to the Architecture page, which has the diagram, the pending work and the endpoints no screen calls', () => {
    const page = render(AdminComponent);
    expect(page.querySelector('a[href="/admin/architecture"]')).not.toBeNull();
    expect(page.querySelector('.unused-endpoints')).toBeNull();
    const swagger = [...page.querySelectorAll<HTMLAnchorElement>('a.swagger-button')].map((link) => [
      link.textContent!.trim(),
      link.getAttribute('href'),
    ]);
    expect(swagger.filter(([name]) => name === 'Dev Swagger').length).toBe(3);
    expect(swagger.filter(([name]) => name === 'Local Swagger').map(([, href]) => href)).toEqual([
      'http://localhost:8081/swagger-ui.html',
      'http://localhost:8082/swagger-ui.html',
      'http://localhost:8083/swagger-ui.html',
    ]);
    expect(swagger.find(([name]) => name === 'Dev Swagger')![1]).toBe('http://localhost:8090/swagger-ui.html');
  });

  it('the Architecture page shows the diagram in the app, the web and iOS to-do lists and the endpoints of each backend no screen calls', () => {
    const page = render(AdminArchitecturePageComponent);
    const frame = page.querySelector('iframe.diagram') as HTMLIFrameElement;
    expect(frame.getAttribute('src')).toBe('/architecture/index.html?embedded=1');
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
    const text = page.textContent!;
    for (const group of [...WEB_TODO, ...IOS_TODO]) {
      expect(text).toContain(group.title);
      expect(text).toContain(group.items[0].item);
    }
    expect(page.querySelector('#pending-web')).not.toBeNull();
    expect(page.querySelector('#pending-ios')).not.toBeNull();
    const rows = [...page.querySelectorAll('.unused-endpoints tbody tr')].map((row) => row.textContent);
    expect(rows.length).toBe(API_COVERAGE.reduce((sum, entry) => sum + unusedEndpoints(entry.endpoints).length, 0));
    expect(rows.some((row) => row!.includes('/api/v1/admin/professions'))).toBe(true);
    expect(rows.some((row) => row!.includes('/api/india/upstox/quotes'))).toBe(true);
  });

  it('keeps the to-do lists non-empty and every item described', () => {
    for (const group of [...WEB_TODO, ...IOS_TODO]) {
      expect(group.items.length).toBeGreaterThan(0);
      group.items.forEach((entry) => expect(entry.item && entry.detail).toBeTruthy());
    }
  });

  it('the Metrics page lists every objective with a link to its panel and marks the ones not measured yet', () => {
    const page = render(AdminMetricsPageComponent);
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
    const rows = [...page.querySelectorAll('tbody tr')];
    expect(rows.length).toBe(SLO_GROUPS.reduce((sum, group) => sum + group.items.length, 0));
    const measured = SLO_GROUPS.flatMap((group) => group.items).filter((item) => item.panel !== null);
    const links = [...page.querySelectorAll<HTMLAnchorElement>('td a')].map((link) => link.getAttribute('href'));
    expect(links).toEqual(measured.map((item) => sloUrl(item.panel, 'now-24h')));
    expect(links.every((href) => href!.includes('/d/folio-slo') && href!.includes('viewPanel=panel-'))).toBe(true);
    expect(page.textContent).toContain('Not measured yet');
    expect(page.textContent).toContain('99.5%');
    expect([...page.querySelectorAll<HTMLAnchorElement>('.range-link')].map((link) => link.target)).toEqual([
      '_blank',
      '_blank',
      '_blank',
      '_blank',
    ]);
  });

  it('the Design page lists every token and shows the shared components', () => {
    HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
    const page = render(AdminDesignPageComponent);
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
    const names = COLOR_TOKENS.flatMap((group) => group.tokens.map((token) => token.name));
    expect(page.querySelectorAll('.swatch').length).toBe(names.length);
    expect(names).toContain('--color-positive-text');
    expect(names.every((name) => name.startsWith('--color-'))).toBe(true);
    expect(page.querySelectorAll('app-badge').length).toBe(5);
    expect(page.querySelector('app-error-banner p[role="alert"]')).not.toBeNull();
    expect(page.querySelector('app-data-table caption')!.textContent!.trim()).toBe('Example table');
    expect(page.querySelector('app-empty-state')).not.toBeNull();
    expect(page.querySelector('app-dialog')).toBeNull();
  });

  it('the Feature comparison page lists every web and iOS feature, and can show only what iOS lacks', () => {
    const page = render(AdminFeatureComparisonPageComponent);
    const all = FEATURE_PARITY.flatMap((group) => group.rows);
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
    expect(page.querySelectorAll('tbody tr').length).toBe(all.length);
    expect(page.querySelector('#parity-summary')!.textContent).toContain(`${all.length} features`);
    const missing = page.querySelectorAll<HTMLButtonElement>('app-choice-toggle button')[1];
    missing.click();
    TestBed.tick();
    const wanted = all.filter((row) => row.ios === 'none' || row.ios === 'partial').length;
    expect(page.querySelectorAll('tbody tr').length).toBe(wanted);
  });

  it('the Endpoints page lists every endpoint with who calls it, and can show only the ones nobody calls', () => {
    localStorage.clear();
    const page = render(AdminEndpointsPageComponent);
    const all = endpointRows();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
    expect(page.querySelectorAll('tbody tr').length).toBe(all.length);
    expect(page.querySelector('#endpoints-summary')!.textContent).toContain(`${all.length} endpoints`);
    const buttons = [...page.querySelectorAll<HTMLButtonElement>('app-choice-toggle button')];
    buttons.find((button) => button.textContent!.includes('Neither'))!.click();
    TestBed.tick();
    expect(page.querySelectorAll('tbody tr').length).toBe(all.filter((row) => row.use === 'none').length);
    const choice = page.querySelector<HTMLSelectElement>('tbody select')!;
    choice.value = 'delete';
    choice.dispatchEvent(new Event('change'));
    TestBed.tick();
    expect(page.querySelector('#endpoints-summary')!.textContent).toContain('1 to delete');
    expect(Object.values(readDecisions())).toEqual(['delete']);
    localStorage.clear();
  });

  it('keeps every comparison row described', () => {
    for (const group of FEATURE_PARITY) {
      expect(group.rows.length).toBeGreaterThan(0);
      group.rows.forEach((row) => expect(row.feature).toBeTruthy());
    }
  });
});
