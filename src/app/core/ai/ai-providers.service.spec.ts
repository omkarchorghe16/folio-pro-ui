import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { signInAs } from '../auth/sign-in-as.testing';
import { AiProvidersService } from './ai-providers.service';

const AVAILABLE = { claude: { available: true, paid: true, model: 'claude-sonnet-5-5' } };

describe('AiProvidersService', () => {
  let http: HttpTestingController;

  function create(role: 'ADMIN' | 'USER'): AiProvidersService {
    signInAs(role);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(AiProvidersService);
    TestBed.tick();
    return service;
  }

  afterEach(() => {
    http.match((request) => request.url.includes('/api/v1/accounts/'));
    http.verify();
    sessionStorage.clear();
  });

  it('offers only Gemini and Groq to someone who is not an admin, and does not even ask', () => {
    const service = create('USER');

    http.expectNone('/api/ai/providers');
    expect(service.providers()).toEqual(['GEMINI', 'GROQ']);
  });

  it('adds Claude last for an admin while the backend says it is available', () => {
    const service = create('ADMIN');

    http.expectOne('/api/ai/providers').flush(AVAILABLE);

    expect(service.providers()).toEqual(['GEMINI', 'GROQ', 'CLAUDE']);
  });

  it('leaves Claude out when the switch is off or the answer fails', () => {
    const service = create('ADMIN');
    http.expectOne('/api/ai/providers').flush({ claude: { available: false, paid: true, model: null } });
    expect(service.providers()).toEqual(['GEMINI', 'GROQ']);

    service.refresh();
    http.expectOne('/api/ai/providers').flush('no', { status: 500, statusText: 'Server Error' });
    expect(service.providers()).toEqual(['GEMINI', 'GROQ']);
  });

  it('reads and changes the settings, then asks again whether Claude is available', () => {
    const service = create('ADMIN');
    http.expectOne('/api/ai/providers').flush({ claude: { available: false, paid: true, model: null } });
    const settings = { enabled: true, configured: true, paid: true, model: 'claude-haiku-5-5', models: [] };

    service.getClaude().subscribe();
    http.expectOne({ method: 'GET', url: '/api/ai/providers/claude' }).flush(settings);
    service.updateClaude(true, 'claude-haiku-5-5').subscribe((saved) => expect(saved.model).toBe('claude-haiku-5-5'));
    const put = http.expectOne({ method: 'PUT', url: '/api/ai/providers/claude' });
    expect(put.request.body).toEqual({ enabled: true, model: 'claude-haiku-5-5' });
    put.flush(settings);
    http.expectOne({ method: 'GET', url: '/api/ai/providers' }).flush(AVAILABLE);

    expect(service.providers()).toContain('CLAUDE');
  });
});
