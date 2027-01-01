import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AiProviderSwitch, AiProviderUsage, AiProvidersService, AiUsage, ClaudeSettings } from '../../core/ai/ai-providers.service';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { AdminFileTypesComponent } from './admin-file-types.component';
import { AiProviderUsageComponent } from './ai-provider-usage.component';

/**
 * AI providers (admin only): an on and off switch for each provider, and the model of Claude, the paid one. Gemini and Groq are
 * on until switched off; Claude is off until switched on. A provider without an API key in the market feed service cannot answer.
 */
@Component({
  selector: 'app-admin-ai-providers-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminFileTypesComponent,
    AiProviderUsageComponent,
    AppDatePipe,
    BadgeComponent,
    ErrorBannerComponent,
    FormsModule,
    RouterLink,
    ShellComponent,
  ],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>AI providers</h1>
            <p>
              Switch each provider on or off. Gemini is asked first, then Groq. Claude is paid, for admins only, and never asked unless
              chosen.
            </p>
          </div>
        </div>
        @if (error()) {
          <app-error-banner [message]="error()" />
        }
        @if (switches(); as list) {
          <section class="card claude" aria-labelledby="providers-heading">
            <h2 id="providers-heading">Providers</h2>
            @for (item of list; track item.provider) {
              <label class="switch" [attr.for]="'provider-' + item.provider">
                <span class="switch-row">
                  <input
                    type="checkbox"
                    [id]="'provider-' + item.provider"
                    [ngModel]="item.enabled"
                    (ngModelChange)="toggle(item, $event)"
                    [disabled]="busy()"
                  />
                  {{ item.name }}
                  @if (item.paid) {
                    <app-badge tone="warning">Paid</app-badge>
                  }
                </span>
                <small>{{ describe(item) }}</small>
                @if (!item.configured) {
                  <small class="warn">No API key is set in the market feed service, so {{ item.name }} cannot answer.</small>
                }
              </label>
              @if (usageOf(item); as usage) {
                <app-ai-provider-usage [usage]="usage" [name]="item.name" />
              }
            }
            @if (usage(); as day) {
              <div class="usage-foot">
                <small>
                  "Today" started at {{ day.dayStartedAt | appDate: 'dateTime' }} and ends at {{ day.resetsAt | appDate: 'dateTime' }},
                  midnight Pacific time, when Google starts Gemini's count again.
                </small>
                <button type="button" class="secondary-button" (click)="loadUsage()">Refresh usage</button>
              </div>
            } @else if (usageFailed()) {
              <small class="warn" role="status">The usage could not be loaded.</small>
            }
            @if (saved()) {
              <p class="saved" role="status">Saved.</p>
            }
          </section>
        } @else if (!error()) {
          <p role="status">Loading…</p>
        }
        @if (settings(); as claude) {
          @if (claudeOn()) {
            <section class="card claude model-card" aria-labelledby="claude-heading">
              <h2 id="claude-heading">Claude <app-badge tone="warning">Paid</app-badge></h2>
              <p class="cost" role="note">
                Claude costs money for every analysis, charged by Anthropic to the API key of the Claude Console account. Set a monthly
                spending limit there. It is asked only when an admin picks the Claude button.
              </p>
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
                      (ngModelChange)="chooseModel($event)"
                    />
                    <span>
                      <strong>{{ option.label }}</strong>
                      <small>{{ option.note }}</small>
                    </span>
                  </label>
                }
              </fieldset>
            </section>
          }
        }
        <app-admin-file-types></app-admin-file-types>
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
    .model-card {
      margin-top: 16px;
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
    .usage-foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      color: var(--color-text-muted);
    }
    .usage-foot small {
      flex: 1 1 260px;
    }
    .saved {
      margin: 0;
      color: var(--color-positive-text);
    }
  `,
})
export class AdminAiProvidersPageComponent implements OnInit {
  private readonly providers = inject(AiProvidersService);

  protected readonly switches = signal<AiProviderSwitch[] | null>(null);
  protected readonly settings = signal<ClaudeSettings | null>(null);
  protected readonly usage = signal<AiUsage | null>(null);
  protected readonly usageFailed = signal(false);
  protected readonly claudeOn = computed(() => !!this.switches()?.some((item) => item.provider === 'CLAUDE' && item.enabled));
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.load();
    this.loadUsage();
  }

  /** Nothing for a paid provider that is off: it has no free quota to watch. */
  protected usageOf(item: AiProviderSwitch): AiProviderUsage | undefined {
    return item.paid && !item.enabled ? undefined : this.usage()?.providers.find(({ provider }) => provider === item.provider);
  }

  protected loadUsage(): void {
    this.usageFailed.set(false);
    this.providers.getUsage().subscribe({
      next: (usage) => this.usage.set(usage),
      error: () => {
        this.usage.set(null);
        this.usageFailed.set(true);
      },
    });
  }

  protected describe(item: AiProviderSwitch): string {
    if (item.provider === 'CLAUDE') {
      return 'On: admins get a Claude button on every analysis page. Off: nobody can use it and the button is hidden.';
    }
    return `On: everyone can use ${item.name}. Off: its button is hidden and no new analysis asks it.`;
  }

  protected toggle(item: AiProviderSwitch, enabled: boolean): void {
    // Follow the box at once, so putting the old value back after a failure is a change that Angular shows.
    const before = this.switches();
    this.switches.update((switches) => switches && switches.map((other) => (other === item ? { ...other, enabled } : other)));
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    this.providers.setSwitch(item.provider, enabled).subscribe({
      next: (switches) => {
        this.switches.set(switches);
        this.busy.set(false);
        this.saved.set(true);
        this.loadClaude();
      },
      error: (failure: unknown) => {
        this.switches.set(before);
        this.failed(failure);
      },
    });
  }

  protected chooseModel(model: string): void {
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    this.providers.updateClaude(true, model).subscribe({
      next: (settings) => {
        this.settings.set(settings);
        this.busy.set(false);
        this.saved.set(true);
      },
      error: (failure: unknown) => this.failed(failure),
    });
  }

  private failed(failure: unknown): void {
    this.busy.set(false);
    this.error.set(accountsErrorMessage(failure, 'The change could not be saved. Try again.'));
    this.load();
  }

  private load(): void {
    this.providers.getSwitches().subscribe({
      next: (switches) => this.switches.set(switches),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The AI providers could not be loaded.')),
    });
    this.loadClaude();
  }

  private loadClaude(): void {
    this.providers.getClaude().subscribe({
      next: (settings) => this.settings.set(settings),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The Claude settings could not be loaded.')),
    });
  }
}
