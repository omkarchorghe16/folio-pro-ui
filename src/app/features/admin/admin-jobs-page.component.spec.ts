import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdminJobsPageComponent } from './admin-jobs-page.component';

const job = (enabled: boolean, lastRunOk: boolean | null = null) => ({
  job: 'DIGEST',
  title: 'News digest',
  schedule: 'Weekdays 09:00 (Chicago)',
  description: 'Sends the news.',
  enabled,
  lastRunAt: lastRunOk === null ? null : '2026-12-25T15:00:00Z',
  lastRunOk,
  lastManualRunAt: null as string | null,
  lastManualRunOk: null as boolean | null,
});

describe('AdminJobsPageComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<AdminJobsPageComponent>>;
  let page: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminJobsPageComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  });

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const box = () => page.querySelector<HTMLInputElement>('#job-DIGEST')!;

  it('shows a job as off and switches it on', async () => {
    http.expectOne({ method: 'GET', url: '/api/jobs' }).flush([job(false)]);
    await settle();
    expect(box().checked).toBe(false);
    box().click();
    const save = http.expectOne({ method: 'PUT', url: '/api/jobs/DIGEST' });
    expect(save.request.body).toEqual({ enabled: true });
    save.flush([job(true, false)]);
    await settle();
    expect(box().checked).toBe(true);
    expect(page.textContent).toContain('Saved.');
    expect(page.textContent).toContain('(failed)');
  });

  it('shows the last run by the schedule and by hand', async () => {
    http
      .expectOne({ method: 'GET', url: '/api/jobs' })
      .flush([{ ...job(false), lastManualRunAt: '2026-12-26T15:00:00Z', lastManualRunOk: false }]);
    await settle();
    const lines = [...page.querySelectorAll('.job small')].map((line) => line.textContent!.replace(/\s+/g, ' ').trim());
    expect(lines).toContain('Last run by its schedule: —');
    expect(lines.at(-1)).toMatch(/^Last run by hand: .*2026.* \(failed\)$/);
  });

  it('says so and reads the switches again when a change cannot be saved', async () => {
    http.expectOne({ method: 'GET', url: '/api/jobs' }).flush([job(false)]);
    await settle();
    box().click();
    await settle();
    http.expectOne({ method: 'PUT', url: '/api/jobs/DIGEST' }).flush(null, { status: 503, statusText: 'away' });
    http.expectOne({ method: 'GET', url: '/api/jobs' }).flush([job(false)]);
    await settle();
    expect(page.querySelector('app-error-banner')!.textContent).toContain('could not be saved');
    expect(box().checked).toBe(false);
  });
});
