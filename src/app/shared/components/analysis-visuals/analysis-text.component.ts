import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { leadAndRest } from './figure-text';

/** A longer text of an AI analysis: its first sentence stands out, the rest follows in short paragraphs, in two columns on a wide screen. */
@Component({
  selector: 'app-analysis-text',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="lead">{{ parts().lead }}</p>
    @if (parts().rest.length) {
      <div class="rest" [class.columns]="parts().rest.length > 1">
        @for (paragraph of parts().rest; track $index) {
          <p>{{ paragraph }}</p>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      /* Named with the host, to win over the paragraphs of a card. */
      :host p.lead {
        max-width: 90ch;
        margin: 0;
        color: var(--color-text-strong);
        font-size: var(--text-lg);
        line-height: 1.55;
      }
      .rest {
        max-width: 90ch;
        margin-top: var(--space-2);
      }
      .rest.columns {
        max-width: none;
        columns: 2 400px;
        column-gap: var(--space-6);
      }
      :host .rest p {
        margin: 0 0 var(--space-3);
        color: var(--color-text);
        font-size: var(--text-md);
        line-height: 1.65;
        break-inside: avoid;
      }
      :host .rest p:last-child {
        margin-bottom: 0;
      }
    `,
  ],
})
export class AnalysisTextComponent {
  readonly text = input.required<string>();
  protected readonly parts = computed(() => leadAndRest(this.text()));
}
