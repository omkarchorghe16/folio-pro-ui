import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LOG_APPS, LOG_COMMANDS, LOGS_DASHBOARD_URL, LogLinkOptions, logsUrl } from '../../core/admin/log-links';
import { ShellComponent } from '../../shared/components/shell/shell.component';

/** Logs and monitoring page (admin only): links into the dev log dashboard (Grafana, log-links.ts) and the terminal commands. */
@Component({
  selector: 'app-admin-logs-page',
  standalone: true,
  imports: [RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-logs-page.component.html',
  styleUrl: './admin-logs-page.component.scss',
})
export class AdminLogsPageComponent {
  readonly logApps = LOG_APPS;
  readonly logCommands = LOG_COMMANDS;
  readonly dashboardUrl = LOGS_DASHBOARD_URL;

  logLink(options: LogLinkOptions): string {
    return logsUrl(options);
  }

  /** Opens the logs of all apps, every panel filtered by the text. */
  searchLogs(event: Event, text: string): void {
    event.preventDefault();
    window.open(logsUrl({ search: text, from: 'now-24h' }), '_blank', 'noopener');
  }
}
