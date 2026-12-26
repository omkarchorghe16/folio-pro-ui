import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { AI_PROVIDERS, AiProvider } from '../sectors/sector-research.models';

const PROVIDERS_URL = '/api/ai/providers';

/** What the signed-in person may use (GET /api/ai/providers). `providers` holds the ones an admin left switched on. */
export interface AiAvailability {
  providers: AiProvider[];
  claude: { available: boolean; paid: boolean; model: string | null };
}

export interface ClaudeModelOption {
  id: string;
  label: string;
  note: string;
}

/** One provider's on and off switch (admin only). `configured` says an API key is set. */
export interface AiProviderSwitch {
  provider: AiProvider;
  name: string;
  paid: boolean;
  enabled: boolean;
  configured: boolean;
}

/** The admin's control of Claude (GET and PUT /api/ai/providers/claude). `configured` says an API key is set. */
export interface ClaudeSettings {
  enabled: boolean;
  configured: boolean;
  paid: boolean;
  model: string;
  models: ClaudeModelOption[];
}

/** The kinds of analysis whose raw answer the backend keeps. */
export type RawAnswerKind = 'stock' | 'etf' | 'etf-type' | 'sector' | 'crypto' | 'ipo' | 'mutual-fund' | 'screener';

/** What the provider returned for one saved analysis: one part for each request that wrote it. */
export interface RawAnswer {
  provider: AiProvider;
  generatedAt: string;
  parts: { part: string; model: string; text: string }[];
}

/**
 * Which AI providers to offer. The backend decides (and enforces it on every call): the free providers an admin left switched
 * on, and Claude, the paid one, only for an admin while it is switched on and has a key. A switched-off provider has no button.
 */
@Injectable({ providedIn: 'root' })
export class AiProvidersService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  /** The free two until the backend answers. */
  private readonly offered = signal<readonly AiProvider[]>(AI_PROVIDERS);

  /** The providers to offer, the free ones first. */
  readonly providers = this.offered.asReadonly();

  constructor() {
    effect(() => {
      // Asked again for another role, because only an admin is offered Claude.
      this.auth.isAdmin();
      if (this.auth.isSignedIn()) {
        this.refresh();
      } else {
        this.offered.set(AI_PROVIDERS);
      }
    });
  }

  /** Asks again, after a switch was changed or a sign in. A failure leaves the free two, never Claude. */
  refresh(): void {
    this.http.get<AiAvailability>(PROVIDERS_URL).subscribe({
      next: (availability) => this.offered.set(availability?.providers ?? AI_PROVIDERS),
      error: () => this.offered.set(AI_PROVIDERS),
    });
  }

  /** Admin only: the provider's own answer behind the analysis it wrote at that time. */
  getRawAnswer(kind: RawAnswerKind, provider: AiProvider, generatedAt: string): Observable<RawAnswer> {
    const params = new HttpParams().set('kind', kind).set('provider', provider).set('generatedAt', generatedAt);
    return this.http.get<RawAnswer>('/api/ai/raw', { params });
  }

  /** Admin only. */
  getSwitches(): Observable<AiProviderSwitch[]> {
    return this.http.get<AiProviderSwitch[]>(`${PROVIDERS_URL}/switches`);
  }

  /** Admin only: switches one provider on or off for everyone. */
  setSwitch(provider: AiProvider, enabled: boolean): Observable<AiProviderSwitch[]> {
    return this.http.put<AiProviderSwitch[]>(`${PROVIDERS_URL}/switches/${provider}`, { enabled }).pipe(tap(() => this.refresh()));
  }

  /** Admin only. */
  getClaude(): Observable<ClaudeSettings> {
    return this.http.get<ClaudeSettings>(`${PROVIDERS_URL}/claude`);
  }

  /** Admin only: switches Claude on or off and chooses its model. */
  updateClaude(enabled: boolean, model: string): Observable<ClaudeSettings> {
    return this.http.put<ClaudeSettings>(`${PROVIDERS_URL}/claude`, { enabled, model }).pipe(tap(() => this.refresh()));
  }
}
