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

const USAGE = {
  dayStartedAt: '2026-01-05T08:00:00Z',
  resetsAt: '2026-01-06T08:00:00Z',
  providers: [
    {
      provider: 'GEMINI',
      appRequests: 12,
      appLimit: 50,
      models: [
        {
          model: 'gemini-a',
          requests: 9,
          refused: 2,
          dailyLimit: 20,
          limitReachedAt: '2026-01-05T18:00:00Z',
          lastRequestAt: '2026-01-05T18:00:00Z',
        },
        { model: 'gemini-b', requests: 1, refused: 0, lastRequestAt: '2026-01-05T18:00:00Z' },
      ],
    },
    {
      provider: 'GROQ',
      appRequests: 50,
      appLimit: 50,
      models: [{ model: 'groq-a', requests: 3, refused: 0, dailyLimit: 1000, remaining: 988, lastRequestAt: '2026-01-05T18:00:00Z' }],
    },
    { provider: 'CLAUDE', appRequests: 0, appLimit: 50, models: [] },
  ],
};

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
    http.match((request) => request.url.includes('/api/v1/accounts/') || request.url.endsWith('/holdings-files/types'));
    http.verify();
    sessionStorage.clear();
  });

  async function load(claude = false, configured = true, usage: object | null = USAGE): Promise<void> {
    http.expectOne({ method: 'GET', url: '/api/ai/providers/switches' }).flush(switches(claude, configured));
    http.expectOne({ method: 'GET', url: '/api/ai/providers/claude' }).flush(SETTINGS);
    const call = http.expectOne({ method: 'GET', url: '/api/ai/providers/usage' });
    if (usage) {
      call.flush(usage);
    } else {
      call.flush('no', { status: 500, statusText: 'Server Error' });
    }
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

  it('shows what is used of each daily limit, and says when the provider has not reported one', async () => {
    await load();
    const [gemini, groq, ...others] = [...page.querySelectorAll('app-ai-provider-usage')].map((block) =>
      block.textContent!.replace(/\s+/g, ' '),
    );

    expect(others).toEqual([]);
    expect(gemini).toContain('12 of 50 used');
    expect(gemini).toContain('gemini-a today Daily limit exceeded');
    expect(gemini).toContain('9 of 20 used');
    expect(gemini).toContain('Gemini has refused requests since');
    expect(gemini!.match(/Daily limit exceeded/g)).toHaveLength(1);
    expect(groq).toMatch(/last 24 hours Limit reached *50 of 50 used/);
    expect(gemini).toContain('Refused for a limit: 2.');
    expect(gemini).toContain('gemini-b today 1 request');
    expect(gemini).toContain('Google does not send its daily limit');
    // Groq's own figure, which counts requests from outside this app too.
    expect(groq).toContain('groq-a today 12 of 1,000 used');
    expect(groq).toContain('988 left, as Groq reported');
    expect(groq).not.toContain('appears here');
  });

  it('keeps the switches when the usage cannot be loaded', async () => {
    await load(false, true, null);
    expect(box('#provider-GEMINI').checked).toBe(true);
    expect(page.textContent).toContain('The usage could not be loaded.');
  });

  it('asks again on Refresh usage', async () => {
    await load();
    (page.querySelector('.usage-foot button') as HTMLButtonElement).click();
    http.expectOne({ method: 'GET', url: '/api/ai/providers/usage' }).flush(USAGE);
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
