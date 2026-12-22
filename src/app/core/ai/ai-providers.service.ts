import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { AI_PROVIDERS, AiProvider } from '../sectors/sector-research.models';

const PROVIDERS_URL = '/api/ai/providers';

/** What the signed-in person may use besides the free providers (GET /api/ai/providers). */
export interface AiAvailability {
  claude: { available: boolean; paid: boolean; model: string | null };
}

export interface ClaudeModelOption {
  id: string;
  label: string;
  note: string;
}

/** The admin's control of Claude (GET and PUT /api/ai/providers/claude). `configured` says an API key is set. */
export interface ClaudeSettings {
  enabled: boolean;
  configured: boolean;
  paid: boolean;
  model: string;
  models: ClaudeModelOption[];
}

/**
 * Claude, the paid AI provider, is for admins only. This service asks the backend (which enforces it on every call) whether the
 * signed-in person may use it right now, so the analysis pages show the Claude button, with its Paid badge, only to an admin
 * while the switch under Admin > AI providers is on and a key is set. Nobody else sees it.
 */
@Injectable({ providedIn: 'root' })
export class AiProvidersService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly claudeAvailable = signal(false);

  /** The providers to offer: the free two, and Claude last when this person may use it. */
  readonly providers = computed<readonly AiProvider[]>(() => (this.claudeAvailable() ? [...AI_PROVIDERS, 'CLAUDE'] : AI_PROVIDERS));

  constructor() {
    effect(() => {
      if (this.auth.isAdmin()) {
        this.refresh();
      } else {
        this.claudeAvailable.set(false);
      }
    });
  }

  /** Asks again, after the switch was changed or a sign in. A failure leaves Claude hidden. */
  refresh(): void {
    this.http.get<AiAvailability>(PROVIDERS_URL).subscribe({
      next: (availability) => this.claudeAvailable.set(availability?.claude?.available === true),
      error: () => this.claudeAvailable.set(false),
    });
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
