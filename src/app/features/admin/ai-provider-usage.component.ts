import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AiModelUsage, AiProviderUsage } from '../../core/ai/ai-providers.service';
import { AiProvider } from '../../core/sectors/sector-research.models';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { AppNumberPipe } from '../../shared/pipes/app-number.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';

/** Where the provider shows the limits of the account itself. */
const LIMIT_PAGES: Partial<Record<AiProvider, string>> = {
  GEMINI: 'https://aistudio.google.com/usage',
  GROQ: 'https://console.groq.com/settings/limits',
};

/** How much of one provider's daily limit is used: this app's own limit, then each model against the provider's limit. */
@Component({
  selector: 'app-ai-provider-usage',
  standalone: true,
  imports: [AppDatePipe, AppNumberPipe, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="line">
      <span
        >This app's own limit, last 24 hours
        @if (usage().appRequests >= usage().appLimit) {
          <app-badge tone="negative">Limit reached</app-badge>
        }
      </span>
      <span>{{ usage().appRequests | appNumber }} of {{ usage().appLimit | appNumber }} used</span>
    </div>
    <div class="track" aria-hidden="true">
      <span [class.full]="usage().appRequests >= usage().appLimit" [style.width.%]="percent(usage().appRequests, usage().appLimit)"></span>
    </div>
    @for (row of models(); track row.model) {
      <div class="line">
        <span
          ><strong>{{ row.model }}</strong> today
          @if (row.limitReachedAt) {
            <app-badge tone="negative">Daily limit exceeded</app-badge>
          }
        </span>
        <span>
          {{ row.used | appNumber }}{{ row.dailyLimit ? ' of ' : '' }}{{ row.dailyLimit ? (row.dailyLimit | appNumber) : '' }}
          {{ row.dailyLimit ? 'used' : row.used === 1 ? 'request' : 'requests' }}
        </span>
      </div>
      @if (row.dailyLimit) {
        <div class="track" aria-hidden="true">
          <span [class.full]="row.limitReachedAt || row.used >= row.dailyLimit" [style.width.%]="percent(row.used, row.dailyLimit)"></span>
        </div>
      }
      @if (row.limitReachedAt) {
        <small class="refused">
          {{ name() }} has refused requests since {{ row.limitReachedAt | appDate: 'time' }} because the daily limit is used up.
        </small>
      }
      @if (row.lastRequestAt) {
        <small>
          @if (row.isReported) {
            {{ row.remaining | appNumber }} left, as {{ name() }} reported at {{ row.lastRequestAt | appDate: 'time' }}.
          } @else {
            Last request at {{ row.lastRequestAt | appDate: 'time' }}.
          }
          @if (row.refused) {
            <span class="refused">Refused for a limit: {{ row.refused | appNumber }}.</span>
          }
        </small>
      }
    }
    @if (hasUnknownLimit()) {
      <small>
        @if (usage().provider === 'GEMINI') {
          Google does not send its daily limit with an answer. It appears here after Google first refuses a request for going over it.
        } @else {
          The daily limit appears here after the next request to {{ name() }}.
        }
      </small>
    }
    @if (limitPage(); as url) {
      <small
        ><a [href]="url" target="_blank" rel="noopener noreferrer">Limits of your {{ name() }} account (new tab)</a></small
      >
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 6px;
      padding: 12px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      font-size: 0.8rem;
    }
    .line {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 2px 12px;
      font-variant-numeric: tabular-nums;
    }
    .track {
      height: 8px;
      overflow: hidden;
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
    }
    .track span {
      display: block;
      height: 100%;
      background: var(--color-primary);
    }
    .track .full {
      background: var(--color-negative);
    }
    small {
      color: var(--color-text-muted);
    }
    .refused {
      color: var(--color-danger-text);
    }
    a {
      color: var(--color-link);
    }
  `,
})
export class AiProviderUsageComponent {
  readonly usage = input.required<AiProviderUsage>();
  readonly name = input.required<string>();

  protected readonly limitPage = computed(() => LIMIT_PAGES[this.usage().provider]);
  protected readonly models = computed(() => this.usage().models.map(withUsed));
  protected readonly hasUnknownLimit = computed(() => this.models().some(({ dailyLimit }) => !dailyLimit));

  protected percent(used: number, limit: number): number {
    return Math.min(100, (used / limit) * 100);
  }
}

/** The provider's own figure also counts requests made outside this app with the same key, so it wins over this app's count. */
function withUsed(row: AiModelUsage) {
  const isReported = !!row.dailyLimit && row.remaining !== null && row.remaining !== undefined;
  return { ...row, isReported, used: isReported ? Math.max(0, row.dailyLimit! - row.remaining!) : row.requests };
}
