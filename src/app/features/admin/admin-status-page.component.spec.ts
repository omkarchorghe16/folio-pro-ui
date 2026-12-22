import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SystemStatus, SystemStatusService } from '../../core/admin/system-status.service';
import { AdminStatusPageComponent } from './admin-status-page.component';

const status: SystemStatus = {
  checkedAt: '2026-12-22T10:00:00Z',
  prometheusAvailable: true,
  services: [
    {
      service: 'folio-accounts-api',
      purpose: 'Sign in',
      status: 'UP',
      responseMillis: 12,
      metrics: {
        requestsPerSecond: 0.5,
        serverErrorRatio: 0.02,
        p95Millis: 40.4,
        heapUsedMegabytes: 120.2,
        heapMaxMegabytes: 512,
        databaseConnectionsActive: 1,
        databaseConnectionsMax: 5,
        uptimeSeconds: 7200,
      },
    },
    { service: 'folio-pro-api', purpose: 'Portfolio', status: 'DOWN', responseMillis: 2000, metrics: null },
  ],
  usage: {
    accountsByStatus: { ACTIVE: 3, DISABLED: 1 },
    activeSessions: 2,
    signInsLast24Hours: 5,
    failedSignInsLast24Hours: 1,
    blockedSignInsLast24Hours: 0,
    registrationsLast24Hours: 0,
  },
};

describe('AdminStatusPageComponent', () => {
  function render(getStatus: () => unknown) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SystemStatusService, useValue: { getStatus } }],
    });
    const fixture = TestBed.createComponent(AdminStatusPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('shows each service with its status and numbers, and counts the ones that are down', () => {
    const fixture = render(() => of(status));
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('1 of 2 services are down');
    const rows = [...page.querySelectorAll('tbody tr')].slice(0, 2).map((row) => row.textContent!.replace(/\s+/g, ' '));
    expect(rows[0]).toContain('UP');
    expect(rows[0]).toContain('0.50');
    expect(rows[0]).toContain('2.00%');
    expect(rows[0]).toContain('120 of 512 MB');
    expect(rows[0]).toContain('1 of 5');
    expect(rows[0]).toContain('2.0 h');
    expect(rows[1]).toContain('DOWN');
    expect(rows[1]).toContain('—');
    expect(page.textContent).toContain('3');
    expect(page.textContent).toContain('DISABLED accounts');
  });

  it('says so when Prometheus is not there, and shows the failure of the call', () => {
    const fixture = render(() => of({ ...status, prometheusAvailable: false }));
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Prometheus is not set');
    TestBed.resetTestingModule();
    const failed = render(() => throwError(() => new Error('x')));
    expect((failed.nativeElement as HTMLElement).querySelector('[role="alert"]')).not.toBeNull();
  });

  it('grades the error figure and formats the missing values', () => {
    const component = render(() => of(status)).componentInstance;
    expect(component.errorTone(null)).toBe('neutral');
    expect(component.errorTone({ serverErrorRatio: 0.02 } as never)).toBe('warning');
    expect(component.errorTone({ serverErrorRatio: 0.2 } as never)).toBe('negative');
    expect(component.uptime({ uptimeSeconds: 120 } as never)).toBe('2 min');
    expect(component.uptime({ uptimeSeconds: 172800 } as never)).toBe('2.0 days');
    expect(component.millis(null)).toBe('—');
  });
});
