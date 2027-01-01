import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FEATURE_PARITY, IOS_STATUS_LABEL, IosStatus, ParityGroup } from '../../core/admin/feature-parity';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { Choice, ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';

type Filter = 'all' | 'missing';

/** Feature comparison (admin only): every web feature next to what the iOS app has, to decide what to build in iOS next. */
@Component({
  selector: 'app-admin-feature-comparison-page',
  standalone: true,
  imports: [BadgeComponent, ChoiceToggleComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-feature-comparison-page.component.html',
  styleUrl: './admin-feature-comparison-page.component.scss',
})
export class AdminFeatureComparisonPageComponent {
  readonly label = IOS_STATUS_LABEL;
  readonly filters: readonly Choice<Filter>[] = [
    { value: 'all', label: 'All features' },
    { value: 'missing', label: 'Missing or partly in iOS' },
  ];
  readonly filter = signal<Filter>('all');

  readonly groups = computed<ParityGroup[]>(() =>
    FEATURE_PARITY.map((group) => ({
      title: group.title,
      rows: this.filter() === 'all' ? group.rows : group.rows.filter((row) => row.ios === 'none' || row.ios === 'partial'),
    })).filter((group) => group.rows.length > 0),
  );

  readonly counts = computed(() => {
    const rows = FEATURE_PARITY.flatMap((group) => group.rows);
    const count = (status: IosStatus) => rows.filter((row) => row.ios === status).length;
    return { total: rows.length, done: count('done'), partial: count('partial'), none: count('none') };
  });

  tone(status: IosStatus): 'positive' | 'warning' | 'negative' | 'neutral' | 'info' {
    return { done: 'positive', partial: 'warning', none: 'negative', skip: 'neutral', 'ios-only': 'info' }[status] as
      'positive' | 'warning' | 'negative' | 'neutral' | 'info';
  }
}
