import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AI_DASHBOARD_URL, AI_PANEL_GROUPS, AI_RANGES, aiPanelUrl } from '../../core/admin/ai-panels';
import { SLO_GROUPS, SLO_DASHBOARD_URL, sloUrl } from '../../core/admin/slo-items';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { CardComponent } from '../../shared/ui/card.component';

interface ShownPanel {
  /** Changes with the range and theme, so a new frame is made: changing a frame's address would add steps to the Back button. */
  key: string;
  title: string;
  height: number;
  wide: boolean;
  frame: SafeResourceUrl;
  open: string;
}

/**
 * Metrics page (admin only): the AI analysis panels of Grafana shown in the page, and the service level objectives with
 * links into the Grafana SLO dashboard that measures them (slo-items.ts, ai-panels.ts).
 */
@Component({
  selector: 'app-admin-metrics-page',
  standalone: true,
  imports: [BadgeComponent, CardComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-metrics-page.component.html',
  styleUrl: './admin-metrics-page.component.scss',
})
export class AdminMetricsPageComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly preferences = inject(PreferencesService);

  readonly groups = SLO_GROUPS;
  readonly dashboardUrl = SLO_DASHBOARD_URL;
  readonly aiDashboardUrl = AI_DASHBOARD_URL;
  readonly aiRanges = AI_RANGES;
  readonly ranges = [
    { label: 'Last hour', from: 'now-1h' },
    { label: 'Last 6 hours', from: 'now-6h' },
    { label: 'Last 24 hours', from: 'now-24h' },
    { label: 'Last 7 days', from: 'now-7d' },
  ];

  /** The time range of the AI panels (Grafana "from"). */
  readonly aiFrom = signal('now-24h');

  /** The AI panels of every group, as embeddable addresses; they follow the chosen range and the app's theme. */
  readonly aiGroups = computed(() => {
    const from = this.aiFrom();
    const theme = this.preferences.theme() === 'LIGHT' ? 'light' : 'dark';
    return AI_PANEL_GROUPS.map((group) => ({
      title: group.title,
      note: group.note,
      panels: group.panels.map((item): ShownPanel => ({
        key: `${from}|${theme}|${item.panel}`,
        title: item.title,
        height: item.height,
        wide: item.wide === true,
        frame: this.sanitizer.bypassSecurityTrustResourceUrl(aiPanelUrl(item.panel, from, theme)),
        open: aiPanelUrl(item.panel, from, theme, false),
      })),
    }));
  });

  link(panel: number | null, from = 'now-24h'): string {
    return sloUrl(panel, from);
  }

  chooseAiRange(from: string): void {
    this.aiFrom.set(from);
  }
}
