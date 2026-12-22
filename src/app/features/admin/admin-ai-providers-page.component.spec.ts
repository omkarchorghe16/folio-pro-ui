import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signInAs } from '../../core/auth/sign-in-as.testing';
import { AdminAiProvidersPageComponent } from './admin-ai-providers-page.component';

const SETTINGS = {
  enabled: false,
  configured: true,
  paid: true,
  model: 'claude-sonnet-5-5',
  models: [
    { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', note: 'Best quality' },
    { id: 'claude-haiku-5-5', label: 'Haiku 5.5', note: 'Cheaper' },
  ],
};

describe('AdminAiProvidersPageComponent', () => {
  let http: HttpTestingController;
  let page: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<AdminAiProvidersPageComponent>>;

  beforeEach(() => {
    signInAs('ADMIN');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminAiProvidersPageComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
    // The service asks once at the start, because an admin is signed in.
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush({ claude: { available: false, paid: true, model: null } });
  });

  afterEach(() => {
    http.match((request) => request.url.includes('/api/v1/accounts/'));
    http.verify();
    sessionStorage.clear();
  });

  async function load(settings = SETTINGS): Promise<void> {
    http.expectOne({ method: 'GET', url: '/api/ai/providers/claude' }).flush(settings);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('says Claude is paid and shows the switch and both models', async () => {
    await load();

    expect(page.querySelector('h2')?.textContent).toContain('Paid');
    expect(page.textContent).toContain('costs money for every analysis');
    expect((page.querySelector('#claude-enabled') as HTMLInputElement).checked).toBe(false);
    expect(page.textContent).toContain('Sonnet 5.5');
    expect(page.textContent).toContain('Haiku 5.5');
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('says what is missing when no API key is set', async () => {
    await load({ ...SETTINGS, configured: false });

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('claude.api-key');
  });

  it('saves the switch with the chosen model, then asks whether Claude is available', async () => {
    await load();

    (page.querySelector('#claude-enabled') as HTMLInputElement).click();
    const put = http.expectOne({ method: 'PUT', url: '/api/ai/providers/claude' });
    expect(put.request.body).toEqual({ enabled: true, model: 'claude-sonnet-5-5' });
    put.flush({ ...SETTINGS, enabled: true });
    http
      .expectOne({ method: 'GET', url: '/api/ai/providers' })
      .flush({ claude: { available: true, paid: true, model: 'claude-sonnet-5-5' } });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('.saved')?.textContent).toContain('Saved');
  });

  it('saves the other model when it is picked', async () => {
    await load();

    (page.querySelector('#claude-model-claude-haiku-5-5') as HTMLInputElement).click();

    const put = http.expectOne({ method: 'PUT', url: '/api/ai/providers/claude' });
    expect(put.request.body).toEqual({ enabled: false, model: 'claude-haiku-5-5' });
    put.flush({ ...SETTINGS, model: 'claude-haiku-5-5' });
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush({ claude: { available: false, paid: true, model: null } });
  });
});
