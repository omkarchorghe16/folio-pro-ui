import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { shareOf, splitFigure } from './figure-text';

export interface Fact {
  label: string;
  value: string;
  note?: string | null;
}

/** Figures of an AI analysis as tiles: the number large, its unit small, and a bar where the figure is a part of a whole. */
@Component({
  selector: 'app-fact-tiles',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      @for (tile of tiles(); track $index) {
        <div class="tile">
          <dt>{{ tile.label }}</dt>
          <dd>
            <span class="figure" [class.words]="!tile.isFigure">{{ tile.lead || '—' }}</span>
            @if (tile.rest) {
              <span class="unit"> {{ tile.rest }}</span>
            }
            @if (tile.share !== null) {
              <span class="track" aria-hidden="true"><i [style.width.%]="tile.share"></i></span>
            }
            @if (tile.note) {
              <small>{{ tile.note }}</small>
            }
          </dd>
        </div>
      }
    </dl>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
        gap: var(--space-3);
        margin: 0;
      }
      .tile {
        padding: var(--space-3) var(--space-4);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface-raised);
      }
      dt {
        color: var(--color-text-muted);
        font-size: var(--text-xs);
      }
      dd {
        margin: var(--space-1) 0 0;
        overflow-wrap: anywhere;
      }
      .figure {
        color: var(--color-text-strong);
        font-size: var(--text-xl);
        font-weight: 700;
        line-height: 1.3;
      }
      .figure.words {
        font-size: var(--text-md);
        font-weight: 600;
      }
      .unit {
        color: var(--color-text);
        font-size: var(--text-sm);
      }
      .track {
        display: block;
        height: 6px;
        margin: 6px 0;
        border-radius: var(--radius-pill);
        background: color-mix(in srgb, var(--color-primary) 18%, transparent);
      }
      .track i {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: var(--color-primary);
      }
      small {
        display: block;
        margin-top: var(--space-1);
        color: var(--color-text-muted);
        font-size: var(--text-xs);
        line-height: 1.45;
      }
      @media (max-width: 620px) {
        dl {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--space-2);
        }
        .tile {
          padding: var(--space-3);
        }
        .figure {
          font-size: var(--text-lg);
        }
      }
    `,
  ],
})
export class FactTilesComponent {
  readonly facts = input.required<readonly Fact[]>();
  protected readonly tiles = computed(() =>
    this.facts().map((fact) => ({ ...fact, ...splitFigure(fact.value ?? ''), share: shareOf(fact.label, fact.value ?? '') })),
  );
}
