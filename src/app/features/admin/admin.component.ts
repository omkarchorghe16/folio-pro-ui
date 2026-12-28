import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_DOCS } from '../../core/admin/api-docs';
import { ADMIN_ACTIONS, AdminAction, AdminActionGroup } from '../../core/admin/admin-actions';
import { AdminActionResult, AdminActionsService } from '../../core/admin/admin-actions.service';
import { AiProvidersService, AiUsage } from '../../core/ai/ai-providers.service';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ConfirmComponent, ConfirmState } from '../../shared/ui/confirm-dialog.component';
import { AdminPromptsComponent } from './admin-prompts.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const GROUPS: readonly { name: AdminActionGroup; description: string }[] = [
  { name: 'Scheduled jobs', description: 'Run a scheduled job now, for example when a scheduled run was missed or failed.' },
  { name: 'Other actions', description: 'Other backend calls, such as health checks.' },
];

/**
 * Admin page: the AI prompt editor (AdminPromptsComponent), links to the sub pages, Swagger links for each backend (API_DOCS), a link to the Architecture page (`public/architecture/index.html`, keep it current with every change, see project rules), then one card
 * per entry in ADMIN_ACTIONS, each with a Run button and the result of its last run.
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AppDatePipe, AdminPromptsComponent, BadgeComponent, CommonModule, ConfirmComponent, RouterLink, ShellComponent],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
})
export class AdminComponent implements OnInit, OnDestroy {
  readonly groups = GROUPS;
  readonly apiDocs = API_DOCS;
  /** The last result of each action, by action id; set when its HTTP call answers. */
  protected readonly results = signal<Record<string, AdminActionResult>>({});
  /** The AI limits that are used up now, named on the AI providers card. */
  protected readonly exceededLimits = signal<readonly string[]>([]);
  protected readonly confirmation = new ConfirmState();
  private readonly running = signal<ReadonlySet<string>>(new Set());
  private readonly subscriptions = new Subscription();

  constructor(
    private readonly adminActionsService: AdminActionsService,
    private readonly aiProviders: AiProvidersService,
  ) {}

  ngOnInit(): void {
    this.subscriptions.add(
      this.aiProviders.getUsage().subscribe({
        next: (usage) => this.exceededLimits.set(describeExceeded(usage)),
        // The AI providers page says when the usage cannot be loaded; the menu works without it.
        error: () => this.exceededLimits.set([]),
      }),
    );
  }

  actionsIn(group: AdminActionGroup): readonly AdminAction[] {
    return ADMIN_ACTIONS.filter((action) => action.group === group);
  }

  isRunning(action: AdminAction): boolean {
    return this.running().has(action.id);
  }

  run(action: AdminAction): void {
    if (this.isRunning(action)) {
      return;
    }
    if (action.confirm) {
      this.confirmation.ask({
        heading: `Run “${action.name}” now?`,
        text: action.confirm,
        action: 'Run now',
        destructive: false,
        onConfirm: () => this.send(action),
      });
      return;
    }
    this.send(action);
  }

  private send(action: AdminAction): void {
    this.running.update((ids) => new Set(ids).add(action.id));
    this.subscriptions.add(
      this.adminActionsService.run(action).subscribe((result) => {
        this.running.update((ids) => new Set([...ids].filter((id) => id !== action.id)));
        this.results.update((all) => ({ ...all, [action.id]: result }));
        if (!result.ok) {
          console.error(`[Admin] ${action.name} failed`, result);
        }
      }),
    );
  }

  /** Shows 8081 URLs without the host so both services read the same way. */
  displayUrl(action: AdminAction): string {
    return action.url.replace(/^https?:\/\/[^/]+/, '');
  }

  slug(text: string): string {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}

function describeExceeded(usage: AiUsage): string[] {
  return usage.providers.flatMap(({ provider, appRequests, appLimit, models }) => [
    ...models.filter(({ limitReachedAt }) => limitReachedAt).map(({ model }) => `Daily limit exceeded: ${model}`),
    ...(appRequests >= appLimit ? [`App limit reached: ${provider}`] : []),
  ]);
}
