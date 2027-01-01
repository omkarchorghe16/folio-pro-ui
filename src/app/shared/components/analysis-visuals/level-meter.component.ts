import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AnalysisTone } from '../../utils/analysis-tone';
import { levelText } from './verdict-scales';

const STEPS: Readonly<Record<string, number>> = { LOW: 1, WEAK: 1, MEDIUM: 2, AVERAGE: 2, HIGH: 3, STRONG: 3 };

/** Low, medium or high as three small steps with the word beside them; the tone says whether that is good. */
@Component({
  selector: 'app-level-meter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="steps" aria-hidden="true">
      @for (step of [1, 2, 3]; track step) {
        <i [class.on]="step <= filled()"></i>
      }
    </span>
    {{ text() }}
  `,
  host: { '[attr.data-tone]': 'tone()', class: 'level-meter' },
  styles: [
    `
      :host {
        --step: var(--color-primary);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--color-text);
        font-size: var(--text-xs);
        font-weight: 600;
        white-space: nowrap;
      }
      :host([data-tone='good']) {
        --step: var(--color-positive);
      }
      :host([data-tone='mid']) {
        --step: var(--color-accent);
      }
      :host([data-tone='bad']) {
        --step: var(--color-negative);
      }
      .steps {
        display: inline-flex;
        gap: 2px;
      }
      i {
        width: 14px;
        height: 7px;
        border-radius: var(--radius-sm);
        background: color-mix(in srgb, var(--step) 22%, transparent);
      }
      i.on {
        background: var(--step);
      }
    `,
  ],
})
export class LevelMeterComponent {
  readonly level = input.required<string>();
  readonly tone = input<AnalysisTone | null>(null);
  /** Follows the word: "impact" gives "High impact". */
  readonly suffix = input('');

  protected readonly filled = computed(() => STEPS[this.level().toUpperCase()] ?? 0);
  protected readonly text = computed(() => `${levelText(this.level())} ${this.suffix()}`.trim());
}
