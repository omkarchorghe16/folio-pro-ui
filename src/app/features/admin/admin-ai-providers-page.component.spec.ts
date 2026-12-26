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

const FREE_ONLY = { providers: ['GEMINI', 'GROQ'], claude: { available: false, paid: true, model: null } };

function switches(claude: boolean, configured = true) {
  return [
    { provider: 'GEMINI', name: 'Gemini', paid: false, enabled: true, configured: true },
    { provider: 'GROQ', name: 'Groq', paid: false, enabled: true, configured: true },
    { provider: 'CLAUDE', name: 'Claude', paid: true, enabled: claude, configured },
  ];
}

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
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush(FREE_ONLY);
  });

  afterEach(() => {
    http.match((request) => request.url.includes('/api/v1/accounts/'));
    http.verify();
    sessionStorage.clear();
  });

  async function load(claude = false, configured = true): Promise<void> {
    http.expectOne({ method: 'GET', url: '/api/ai/providers/switches' }).flush(switches(claude, configured));
    http.expectOne({ method: 'GET', url: '/api/ai/providers/claude' }).flush(SETTINGS);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const box = (id: string) => page.querySelector(id) as HTMLInputElement;

  it('shows a switch for each provider, Claude off and marked as paid, and no model choice', async () => {
    await load();

    expect(box('#provider-GEMINI').checked).toBe(true);
    expect(box('#provider-GROQ').checked).toBe(true);
    expect(box('#provider-CLAUDE').checked).toBe(false);
    expect(page.textContent).toContain('Paid');
    expect(page.textContent).not.toContain('Sonnet 5.5');
  });

  it('says which provider has no API key', async () => {
    await load(false, false);

    expect(page.textContent).toContain('so Claude cannot answer');
  });

  it('switches a provider off and asks again what is on offer', async () => {
    await load();

    box('#provider-GROQ').click();
    const put = http.expectOne({ method: 'PUT', url: '/api/ai/providers/switches/GROQ' });
    expect(put.request.body).toEqual({ enabled: false });
    put.flush(switches(false));
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush(FREE_ONLY);
    http.expectOne({ method: 'GET', url: '/api/ai/providers/claude' }).flush(SETTINGS);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('.saved')?.textContent).toContain('Saved');
  });

  it('offers the Claude model choice while Claude is on, and saves it', async () => {
    await load(true);
    expect(page.textContent).toContain('costs money for every analysis');

    box('#claude-model-claude-haiku-5-5').click();

    const put = http.expectOne({ method: 'PUT', url: '/api/ai/providers/claude' });
    expect(put.request.body).toEqual({ enabled: true, model: 'claude-haiku-5-5' });
    put.flush({ ...SETTINGS, enabled: true, model: 'claude-haiku-5-5' });
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush(FREE_ONLY);
  });
});
