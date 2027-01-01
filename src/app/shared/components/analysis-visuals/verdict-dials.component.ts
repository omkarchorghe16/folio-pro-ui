import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Dial } from './verdict-scales';

/** The verdict of an AI analysis as half-circle dials. The colour says good, middling or bad, and the word under the dial the same. */
@Component({
  selector: 'app-verdict-dials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      @for (dial of dials(); track dial.label) {
        <div class="dial" [attr.data-tone]="dial.tone" [attr.data-dial]="dial.label">
          <dt>{{ dial.label }}</dt>
          <dd>
            <svg viewBox="0 0 100 58" aria-hidden="true">
              @for (arc of dial.arcs; track $index) {
                <path [attr.d]="arc.path" [attr.data-tone]="arc.tone" [class.on]="arc.isOn" />
              }
              @if (dial.tone) {
                <g [attr.transform]="'rotate(' + dial.needle + ' 50 50)'"><path class="needle" d="M 48 50 L 50 20 L 52 50 Z" /></g>
              }
              <circle cx="50" cy="50" r="4.5" />
            </svg>
            <strong>{{ dial.text }}</strong>
          </dd>
        </div>
      }
    </dl>
  `,
  styles: [
    `
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: var(--space-3);
        margin: 0;
      }
      [data-tone='good'] {
        --dial: var(--color-positive);
      }
      [data-tone='mid'] {
        --dial: var(--color-accent);
      }
      [data-tone='bad'] {
        --dial: var(--color-negative);
      }
      .dial {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: var(--space-4) var(--space-3);
        border: 1px solid color-mix(in srgb, var(--dial, var(--color-border)) 35%, transparent);
        border-radius: var(--radius-md);
        background: color-mix(in srgb, var(--dial, var(--color-border)) 8%, var(--color-surface-raised));
        text-align: center;
      }
      dt {
        color: var(--color-text-muted);
        font-size: var(--text-sm);
      }
      dd {
        margin: var(--space-2) 0 0;
      }
      svg {
        display: block;
        width: 132px;
        margin: 0 auto;
      }
      svg > path {
        fill: none;
        stroke: var(--dial);
        stroke-width: 10;
        opacity: 0.25;
      }
      svg > path.on {
        opacity: 1;
      }
      .needle,
      circle {
        fill: var(--color-text);
      }
      strong {
        display: block;
        margin-top: var(--space-1);
        color: var(--color-text-strong);
        font-size: var(--text-lg);
      }
      @media (max-width: 620px) {
        dl {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        svg {
          width: 104px;
        }
      }
    `,
  ],
})
export class VerdictDialsComponent {
  readonly dials = input.required<readonly Dial[]>();
}
