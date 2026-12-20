import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SizeClass } from '../../../core/sectors/sector-research.models';

const LABELS: Record<string, string> = { LARGE: 'Large', MID: 'Mid', SMALL: 'Small' };

/**
 * The size of a peer company or alternative ETF ("Small · $1.2B"). Small and mid sizes are drawn with the accent color,
 * because they are the ideas beyond the big names; large ones are muted. Nothing shows when the size is unknown.
 */
@Component({
  selector: 'app-scale-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (label(); as text) {
    <span class="badge" [class.highlight]="highlight()" [attr.title]="'Size among its kind: ' + text"
      >{{ text }}
      @if (size()) {
        · {{ size() }}
      }
    </span>
  }`,
  styles: [
    `
      .badge {
        display: inline-block;
        margin-left: 6px;
        padding: 1px 8px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-pill);
        color: var(--color-text-muted);
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }
      .badge.highlight {
        color: var(--color-accent);
        border-color: currentColor;
      }
    `,
  ],
})
export class ScaleBadgeComponent {
  readonly scale = input<SizeClass | null | undefined>('');
  /** A rough size with its unit, such as "$1.2B", as the model wrote it. */
  readonly size = input<string | null | undefined>('');

  protected readonly label = computed(() => LABELS[this.scale() ?? ''] ?? '');
  protected readonly highlight = computed(() => this.scale() === 'SMALL' || this.scale() === 'MID');
}
