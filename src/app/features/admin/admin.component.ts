import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { API_DOCS } from '../../core/admin/api-docs';
import { ADMIN_ACTIONS, AdminAction, AdminActionGroup } from '../../core/admin/admin-actions';
import { LOG_APPS, LOG_COMMANDS, LOGS_DASHBOARD_URL, LogLinkOptions, logsUrl } from '../../core/admin/log-links';
import { AdminActionResult, AdminActionsService } from '../../core/admin/admin-actions.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminAccountsComponent } from './admin-accounts.component';
import { AdminActivityComponent } from './admin-activity.component';
import { AdminPromptsComponent } from './admin-prompts.component';

const GROUPS: readonly { name: AdminActionGroup; description: string }[] = [
  { name: 'Scheduled jobs', description: 'Run a scheduled job now, for example when a scheduled run was missed or failed.' },
  { name: 'Other actions', description: 'Other backend calls, such as health checks.' },
];

/**
 * Admin page: the AI prompt editor (AdminPromptsComponent), links into the dev logs (Grafana, log-links.ts), Swagger links for each backend (API_DOCS), then one card
 * per entry in ADMIN_ACTIONS, each with a Run button and the result of its last run.
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AdminAccountsComponent, AdminActivityComponent, AdminPromptsComponent, CommonModule, ShellComponent],
  // Results arrive in HTTP callbacks, so the view must refresh without OnPush inputs changing.
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
})
export class AdminComponent implements OnDestroy {
  readonly groups = GROUPS;
  readonly apiDocs = API_DOCS;
  readonly logApps = LOG_APPS;
  readonly logCommands = LOG_COMMANDS;
  readonly dashboardUrl = LOGS_DASHBOARD_URL;
  results: Record<string, AdminActionResult> = {};
  private readonly running = new Set<string>();
  private readonly subscriptions = new Subscription();

  constructor(private readonly adminActionsService: AdminActionsService) {}

  actionsIn(group: AdminActionGroup): readonly AdminAction[] {
    return ADMIN_ACTIONS.filter((action) => action.group === group);
  }

  isRunning(action: AdminAction): boolean {
    return this.running.has(action.id);
  }

  run(action: AdminAction): void {
    if (this.isRunning(action) || (action.confirm && !window.confirm(action.confirm))) {
      return;
    }
    this.running.add(action.id);
    this.subscriptions.add(this.adminActionsService.run(action).subscribe((result) => {
      this.running.delete(action.id);
      this.results = { ...this.results, [action.id]: result };
      if (!result.ok) {
        console.error(`[Admin] ${action.name} failed`, result);
      }
    }));
  }

  logLink(options: LogLinkOptions): string {
    return logsUrl(options);
  }

  /** Opens the logs of all apps, every panel filtered by the text. */
  searchLogs(event: Event, text: string): void {
    event.preventDefault();
    window.open(logsUrl({ search: text, from: 'now-24h' }), '_blank', 'noopener');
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
