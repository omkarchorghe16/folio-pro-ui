import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AiProvidersService, ClaudeSettings } from '../../core/ai/ai-providers.service';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/**
 * AI providers (admin only): the switch and the model of Claude, the paid provider. Claude is off until it is switched on here,
 * only an admin can use it, and it needs an API key in the market feed service (the page says when the key is missing).
 */
@Component({
  selector: 'app-admin-ai-providers-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeComponent, ErrorBannerComponent, FormsModule, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>AI providers</h1>
            <p>Gemini and Groq are free and open to everyone. Claude is paid and for admins only.</p>
          </div>
        </div>
        @if (error()) {
          <app-error-banner [message]="error()" />
        }
        @if (settings(); as claude) {
          <section class="card claude" aria-labelledby="claude-heading">
            <h2 id="claude-heading">Claude <app-badge tone="warning">Paid</app-badge></h2>
            <p class="cost" role="note">
              Claude costs money for every analysis, charged by Anthropic to the API key of the Claude Console account. Set a monthly
              spending limit there. Free Gemini and Groq quotas are not touched while Claude answers.
            </p>
            @if (!claude.configured) {
              <p class="warn" role="alert">
                No API key is set in the market feed service, so Claude cannot answer yet. Add <code>claude.api-key</code> to its
                <code>application-secrets.yml</code> (or <code>CLAUDE_API_KEY</code>) and restart it.
              </p>
            }
            <label class="switch" for="claude-enabled">
              <span class="switch-row">
                <input
                  id="claude-enabled"
                  type="checkbox"
                  [ngModel]="claude.enabled"
                  (ngModelChange)="save($event, claude.model)"
                  [disabled]="busy()"
                />
                Turn Claude on for admins
              </span>
              <small>
                On: an admin sees a Claude button on every analysis page, and "Analyse" asks Claude first, then Gemini, then Groq. Everyone
                else keeps Gemini, then Groq. Off: nobody can use Claude.
              </small>
            </label>
            <fieldset [disabled]="busy()">
              <legend>Model</legend>
              @for (option of claude.models; track option.id) {
                <label class="model" [attr.for]="'claude-model-' + option.id">
                  <input
                    type="radio"
                    name="claude-model"
                    [id]="'claude-model-' + option.id"
                    [value]="option.id"
                    [ngModel]="claude.model"
                    (ngModelChange)="save(claude.enabled, $event)"
                  />
                  <span>
                    <strong>{{ option.label }}</strong>
                    <small>{{ option.note }}</small>
                  </span>
                </label>
              }
            </fieldset>
            @if (saved()) {
              <p class="saved" role="status">Saved.</p>
            }
          </section>
        } @else if (!error()) {
          <p role="status">Loading…</p>
        }
      </div>
    </app-shell>
  `,
  styles: `
    .back-link {
      display: inline-block;
      margin-bottom: 10px;
      color: var(--color-link);
      font-size: 0.8rem;
    }
    .claude {
      display: grid;
      gap: 14px;
      padding: 22px;
      max-width: 680px;
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 1.1rem;
    }
    .cost,
    .warn {
      margin: 0;
      font-size: 0.85rem;
      color: var(--color-text-muted);
    }
    .warn {
      color: var(--color-danger-text);
    }
    .switch,
    .model {
      display: grid;
      gap: 6px;
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
    .switch-row {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--color-text);
      font-size: 0.9rem;
    }
    fieldset {
      display: grid;
      gap: 10px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 12px;
    }
    legend {
      padding: 0 6px;
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
    .model {
      grid-template-columns: auto 1fr;
      align-items: start;
      gap: 10px;
      color: var(--color-text);
    }
    .model small {
      display: block;
      color: var(--color-text-muted);
    }
    .saved {
      margin: 0;
      color: var(--color-positive-text);
    }
  `,
})
export class AdminAiProvidersPageComponent implements OnInit {
  private readonly providers = inject(AiProvidersService);

  protected readonly settings = signal<ClaudeSettings | null>(null);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.providers.getClaude().subscribe({
      next: (settings) => this.settings.set(settings),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The Claude settings could not be loaded.')),
    });
  }

  protected save(enabled: boolean, model: string): void {
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    this.providers.updateClaude(enabled, model).subscribe({
      next: (settings) => {
        this.settings.set(settings);
        this.busy.set(false);
        this.saved.set(true);
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.error.set(accountsErrorMessage(failure, 'The Claude settings could not be saved. Try again.'));
        this.providers.getClaude().subscribe((settings) => this.settings.set(settings));
      },
    });
  }
}
