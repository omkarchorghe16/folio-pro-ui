import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SLO_GROUPS, SLO_DASHBOARD_URL, sloUrl } from '../../core/admin/slo-items';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { CardComponent } from '../../shared/ui/card.component';

/** Metrics page (admin only): the service level objectives and links into the Grafana SLO dashboard that measures them (slo-items.ts). */
@Component({
  selector: 'app-admin-metrics-page',
  standalone: true,
  imports: [BadgeComponent, CardComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-metrics-page.component.html',
  styleUrl: './admin-metrics-page.component.scss',
})
export class AdminMetricsPageComponent {
  readonly groups = SLO_GROUPS;
  readonly dashboardUrl = SLO_DASHBOARD_URL;
  readonly ranges = [
    { label: 'Last hour', from: 'now-1h' },
    { label: 'Last 6 hours', from: 'now-6h' },
    { label: 'Last 24 hours', from: 'now-24h' },
    { label: 'Last 7 days', from: 'now-7d' },
  ];

  link(panel: number | null, from = 'now-24h'): string {
    return sloUrl(panel, from);
  }
}
