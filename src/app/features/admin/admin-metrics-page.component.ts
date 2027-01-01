import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, concat, map, of, switchMap } from 'rxjs';
import { AI_DASHBOARD_URL, AI_PANEL_GROUPS, AI_RANGES, aiPanelUrl } from '../../core/admin/ai-panels';
import { count, kindName, percent, providerName, ratioTone, seconds } from '../../core/admin/ai-usage-format';
import { AiUsage, AiUsageRange, SystemStatusService } from '../../core/admin/system-status.service';
import { SLO_GROUPS, SLO_DASHBOARD_URL, sloUrl } from '../../core/admin/slo-items';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { CardComponent } from '../../shared/ui/card.component';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';

/** What the cards show: loading, the numbers, or why there are none. */
type AiUsageState = { kind: 'loading' } | { kind: 'ready'; usage: AiUsage } | { kind: 'failed' };

const RANGE_OF_FROM: Record<string, AiUsageRange> = {
  'now-1h': '1h',
  'now-6h': '6h',
  'now-24h': '24h',
  'now-7d': '7d',
  'now-30d': '30d',
};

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
  imports: [BadgeComponent, CardComponent, ChoiceToggleComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-metrics-page.component.html',
  styleUrl: './admin-metrics-page.component.scss',
})
export class AdminMetricsPageComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly preferences = inject(PreferencesService);
  private readonly status = inject(SystemStatusService);

  readonly groups = SLO_GROUPS;
  readonly dashboardUrl = SLO_DASHBOARD_URL;
  readonly aiDashboardUrl = AI_DASHBOARD_URL;
  readonly aiRanges = AI_RANGES.map(({ label, from }) => ({ label, value: from }));
  readonly ranges = [
    { label: 'Last hour', from: 'now-1h' },
    { label: 'Last 6 hours', from: 'now-6h' },
    { label: 'Last 24 hours', from: 'now-24h' },
    { label: 'Last 7 days', from: 'now-7d' },
  ];

  /** The time range of the AI panels (Grafana "from"). */
  readonly aiFrom = signal('now-24h');

  /** The numbers on the cards: read again whenever the range changes. */
  readonly usage = toSignal(
    toObservable(this.aiFrom).pipe(
      switchMap((from) =>
        concat(
          of<AiUsageState>({ kind: 'loading' }),
          this.status.getAiUsage(RANGE_OF_FROM[from] ?? '24h').pipe(
            map((usage): AiUsageState => ({ kind: 'ready', usage })),
            catchError(() => of<AiUsageState>({ kind: 'failed' })),
          ),
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } as AiUsageState },
  );

  readonly seconds = seconds;
  readonly percent = percent;
  readonly count = count;
  readonly kindName = kindName;
  readonly providerName = providerName;
  readonly ratioTone = ratioTone;

  /** The badge colour of a share that gave an answer. */
  badgeTone(value: number | null): BadgeTone {
    const tone = ratioTone(value);
    return tone === 'good' ? 'positive' : tone === 'warn' ? 'warning' : tone === 'bad' ? 'negative' : 'neutral';
  }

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
