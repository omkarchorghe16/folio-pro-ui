import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signInAs } from '../auth/sign-in-as.testing';
import { AlertBellComponent } from '../../shared/components/alert-bell/alert-bell.component';
import { AdminAlertsPageComponent } from '../../features/admin/admin-alerts-page.component';
import { AlertsService } from './alerts.service';

const ANSWER = {
  checkedAt: '2026-12-26T10:00:00Z',
  available: true,
  unread: 2,
  lastBackup: { finishedAt: '2026-12-25T20:00:00Z', sizeBytes: 16 * 1024 * 1024 },
  alerts: [
    {
      kind: 'ServiceDown',
      severity: 'critical',
      subject: 'folio-pro-api',
      title: 'folio-pro-api is down',
      advice: 'Open System status.',
      startedAt: '2026-12-26T09:00:00Z',
      endedAt: null,
      unread: true,
    },
    {
      kind: 'JobFailed',
      severity: 'warning',
      subject: 'DIGEST',
      title: 'The job DIGEST failed',
      advice: 'Search the logs.',
      startedAt: '2026-12-25T09:00:00Z',
      endedAt: '2026-12-25T10:00:00Z',
      unread: true,
    },
  ],
};

describe('alerts', () => {
  let http: HttpTestingController;

  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] }));

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  function setUp(role: 'ADMIN' | 'USER'): AlertsService {
    signInAs(role);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AlertsService);
  }

  const asks = () => http.match((request) => request.url.endsWith('/admin/alerts'));

  it('asks for an admin when a page opens, then once a minute', async () => {
    setUp('ADMIN').start();
    await TestBed.inject(Router).navigateByUrl('/one');
    await TestBed.inject(Router).navigateByUrl('/two');
    expect(asks()).toHaveLength(1);
    vi.advanceTimersByTime(60_000);
    expect(asks()).toHaveLength(1);
  });

  it('never asks for a user', async () => {
    setUp('USER').start();
    await TestBed.inject(Router).navigateByUrl('/one');
    vi.advanceTimersByTime(120_000);
    expect(asks()).toHaveLength(0);
  });

  it('the bell shows the count, and opening it marks the alerts as seen', () => {
    const service = setUp('ADMIN');
    service.refresh();
    asks()[0].flush(ANSWER);
    const fixture = TestBed.createComponent(AlertBellComponent);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Alerts, 2 new');
    button.click();
    http.expectOne((request) => request.url.endsWith('/admin/alerts/seen')).flush(null);
    fixture.detectChanges();
    expect(button.getAttribute('aria-label')).toBe('Alerts');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('folio-pro-api is down');
    document.body.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('the page lists the alerts and the last backup, and says when the checks cannot be read', () => {
    const service = setUp('ADMIN');
    const fixture = TestBed.createComponent(AdminAlertsPageComponent);
    fixture.detectChanges();
    asks()[0].flush(ANSWER);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('article.alert')).toHaveLength(2);
    expect(page.querySelector('.backup')!.textContent).toContain('(16 MB)');
    expect(page.textContent).toContain('Open System status.');
    expect(page.textContent).not.toContain('Search the logs.');

    service.refresh();
    asks()[0].flush({ ...ANSWER, available: false, alerts: [], unread: 0, lastBackup: null });
    fixture.detectChanges();
    expect(page.textContent).toContain('nothing is being checked');
    expect(page.textContent).not.toContain('No alerts in the last 7 days');
  });
});
