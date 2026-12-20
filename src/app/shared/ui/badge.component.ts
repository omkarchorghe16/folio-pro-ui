import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'info' | 'positive' | 'negative' | 'warning';

/** A small pill with a short label (a state, a count). Colour comes from the tone, never from the page. */
@Component({
  selector: 'app-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="app-badge" [attr.data-tone]="tone()"><ng-content /></span>`,
  styles: `
    .app-badge {
      --tone: var(--color-text);
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
      border-radius: var(--radius-pill);
      background: color-mix(in srgb, var(--tone) 12%, transparent);
      color: color-mix(in srgb, var(--tone) 65%, var(--color-text));
      font-size: var(--text-xs);
      font-weight: 600;
      white-space: nowrap;
    }
    [data-tone='info'] {
      --tone: var(--color-link);
    }
    [data-tone='positive'] {
      --tone: var(--color-positive);
    }
    [data-tone='negative'] {
      --tone: var(--color-negative);
    }
    [data-tone='warning'] {
      --tone: var(--color-accent);
    }
  `,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
}
