import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface StripPart {
  /** What the legend says: "3 high". */
  text: string;
  value: number;
  tone: 'good' | 'mid' | 'bad' | 'one' | 'two' | 'three';
}

/** One whole split into a few parts: a thin bar with a legend that names each part. */
@Component({
  selector: 'app-split-strip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="strip" aria-hidden="true">
      @for (part of shown(); track $index) {
        <i [attr.data-part]="part.tone" [style.flex-grow]="part.value"></i>
      }
    </span>
    <p>
      @for (part of shown(); track $index) {
        <span><i [attr.data-part]="part.tone"></i>{{ part.text }}</span>
      }
    </p>
  `,
  styles: [
    `
      :host {
        display: block;
        margin-bottom: var(--space-4);
      }
      .strip {
        display: flex;
        gap: 2px;
        height: 10px;
        overflow: hidden;
        border-radius: var(--radius-pill);
      }
      .strip i {
        flex-basis: 0;
      }
      :host p {
        display: flex;
        flex-wrap: wrap;
        gap: 4px var(--space-4);
        margin: var(--space-2) 0 0;
        font-size: var(--text-sm);
      }
      p i {
        display: inline-block;
        width: 10px;
        height: 10px;
        margin-right: 6px;
        border-radius: var(--radius-sm);
      }
      [data-part='good'] {
        background: var(--color-positive);
      }
      [data-part='mid'] {
        background: var(--color-accent);
      }
      [data-part='bad'] {
        background: var(--color-negative);
      }
      [data-part='one'] {
        background: var(--color-primary);
      }
      [data-part='two'] {
        background: color-mix(in srgb, var(--color-primary) 60%, var(--color-surface));
      }
      [data-part='three'] {
        background: color-mix(in srgb, var(--color-primary) 32%, var(--color-surface));
      }
    `,
  ],
})
export class SplitStripComponent {
  readonly parts = input.required<readonly StripPart[]>();
  protected readonly shown = computed(() => this.parts().filter((part) => part.value > 0));
}
