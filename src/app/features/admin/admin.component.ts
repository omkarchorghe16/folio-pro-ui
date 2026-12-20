import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_COVERAGE, unusedEndpoints } from '../../core/admin/api-coverage';
import { API_DOCS } from '../../core/admin/api-docs';
import { ADMIN_ACTIONS, AdminAction, AdminActionGroup } from '../../core/admin/admin-actions';
import { AdminActionResult, AdminActionsService } from '../../core/admin/admin-actions.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminPromptsComponent } from './admin-prompts.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const GROUPS: readonly { name: AdminActionGroup; description: string }[] = [
  { name: 'Scheduled jobs', description: 'Run a scheduled job now, for example when a scheduled run was missed or failed.' },
  { name: 'Other actions', description: 'Other backend calls, such as health checks.' },
];

/**
 * Admin page: the AI prompt editor (AdminPromptsComponent), links to the sub pages, Swagger links for each backend (API_DOCS), the architecture diagram link, the endpoints of each backend this app does not call, then one card
 * per entry in ADMIN_ACTIONS, each with a Run button and the result of its last run.
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AppDatePipe, AdminPromptsComponent, CommonModule, RouterLink, ShellComponent],
  // Results arrive in HTTP callbacks, so the view must refresh without OnPush inputs changing.
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
})
export class AdminComponent implements OnDestroy {
  readonly groups = GROUPS;
  readonly apiDocs = API_DOCS;
  /** The architecture page is a static file in `public/architecture/`; keep it current with every change (see project rules). */
  readonly architectureUrl = '/architecture/index.html';
  /** Per backend: how many endpoints it has and which of them no screen calls. */
  readonly coverage = API_COVERAGE.map((entry) => ({ ...entry, unused: unusedEndpoints(entry.endpoints) }));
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
