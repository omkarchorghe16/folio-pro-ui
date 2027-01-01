import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ENDPOINT_USE_LABEL,
  EndpointDecision,
  EndpointRow,
  EndpointUse,
  endpointKey,
  endpointRows,
  readDecisions,
  writeDecisions,
} from '../../core/admin/endpoint-rows';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { Choice, ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';

type UseFilter = EndpointUse | 'all';

interface EndpointGroup {
  title: string;
  rows: EndpointRow[];
}

/**
 * Endpoints (admin only): every endpoint of the three backends, what it does, and whether the web app and the iOS app call
 * it, so the owner can decide which to keep and which to delete. The keep or delete marks are kept in this browser only.
 */
@Component({
  selector: 'app-admin-endpoints-page',
  standalone: true,
  imports: [BadgeComponent, ChoiceToggleComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-endpoints-page.component.html',
  styleUrl: './admin-endpoints-page.component.scss',
})
export class AdminEndpointsPageComponent {
  readonly useLabel = ENDPOINT_USE_LABEL;
  readonly useFilters: readonly Choice<UseFilter>[] = [
    { value: 'all', label: 'All' },
    { value: 'none', label: 'Neither (candidates to delete)' },
    ...(['web', 'ios', 'both'] as const).map((value) => ({ value, label: ENDPOINT_USE_LABEL[value] })),
  ];
  readonly allRows = endpointRows();
  readonly services = [...new Set(this.allRows.map((row) => row.service))];

  readonly service = signal('all');
  readonly use = signal<UseFilter>('all');
  readonly query = signal('');
  readonly decisions = signal<Record<string, EndpointDecision>>(readDecisions());

  readonly counts = computed(() => {
    const count = (use: EndpointUse) => this.allRows.filter((row) => row.use === use).length;
    const marked = Object.values(this.decisions());
    return {
      total: this.allRows.length,
      both: count('both'),
      web: count('web'),
      ios: count('ios'),
      none: count('none'),
      keep: marked.filter((decision) => decision === 'keep').length,
      remove: marked.filter((decision) => decision === 'delete').length,
    };
  });

  readonly shown = computed(() => {
    const text = this.query().trim().toLowerCase();
    return this.allRows.filter(
      (row) =>
        (this.service() === 'all' || row.service === this.service()) &&
        (this.use() === 'all' || row.use === this.use()) &&
        (!text || `${row.method} ${row.path} ${row.summary} ${row.description} ${row.area}`.toLowerCase().includes(text)),
    );
  });

  readonly groups = computed<EndpointGroup[]>(() => {
    const groups = new Map<string, EndpointRow[]>();
    for (const row of this.shown()) {
      const title = `${row.service} · ${row.area}`;
      groups.set(title, [...(groups.get(title) ?? []), row]);
    }
    return [...groups].map(([title, rows]) => ({ title, rows }));
  });

  tone(use: EndpointUse): BadgeTone {
    return { both: 'positive', web: 'info', ios: 'info', none: 'negative' }[use] as BadgeTone;
  }

  decisionOf(row: EndpointRow): EndpointDecision {
    return this.decisions()[endpointKey(row)] ?? 'undecided';
  }

  decide(row: EndpointRow, event: Event): void {
    const value = (event.target as HTMLSelectElement).value as EndpointDecision;
    const next = { ...this.decisions() };
    if (value === 'undecided') {
      delete next[endpointKey(row)];
    } else {
      next[endpointKey(row)] = value;
    }
    this.decisions.set(next);
    writeDecisions(next);
  }

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  setService(event: Event): void {
    this.service.set((event.target as HTMLSelectElement).value);
  }
}
