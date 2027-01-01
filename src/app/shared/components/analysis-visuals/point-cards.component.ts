import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Point, toPoint } from './figure-text';

const MARKS = { good: '✓', bad: '✕', look: '?', note: '•' } as const;

/** Short findings as a list with a mark in front: what is good, what is bad, what to look into and what is worth noting. */
@Component({
  selector: 'app-point-cards',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (heading()) {
      <h4>{{ heading() }}</h4>
    }
    <ul>
      @for (point of shown(); track $index) {
        <li>
          <span class="mark" aria-hidden="true">{{ marks[kind()] }}</span>
          <div>
            @if (point.detail) {
              <strong>{{ point.title }}</strong> <span class="detail">{{ point.detail }}</span>
            } @else {
              {{ point.title }}
            }
          </div>
        </li>
      }
    </ul>
  `,
  host: { '[attr.data-kind]': 'kind()' },
  styles: [
    `
      :host {
        --mark: var(--color-primary);
        display: block;
      }
      :host([data-kind='good']) {
        --mark: var(--color-positive);
      }
      :host([data-kind='bad']) {
        --mark: var(--color-negative);
      }
      :host h4 {
        display: flex;
        align-items: center;
        gap: 9px;
        margin: 0 0 var(--space-3);
        color: var(--color-text-strong);
        font-size: var(--text-lg);
      }
      h4::before {
        content: '';
        width: 4px;
        height: 1.05em;
        border-radius: var(--radius-pill);
        background: var(--mark);
      }
      ul {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
        gap: var(--space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        grid-template-columns: 22px minmax(0, 1fr);
        gap: var(--space-3);
        padding: var(--space-3);
        border-radius: var(--radius-md);
        background: color-mix(in srgb, var(--mark) 8%, var(--color-surface-raised));
        font-size: var(--text-sm);
        line-height: 1.55;
      }
      .mark {
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--mark) 24%, transparent);
        color: var(--color-text-strong);
        font-size: var(--text-xs);
        font-weight: 700;
      }
      strong {
        display: block;
        color: var(--color-text-strong);
      }
    `,
  ],
})
export class PointCardsComponent {
  readonly points = input.required<readonly (string | Point)[]>();
  readonly kind = input<keyof typeof MARKS>('note');
  readonly heading = input('');

  protected readonly marks = MARKS;
  protected readonly shown = computed(() => this.points().map((point) => (typeof point === 'string' ? toPoint(point) : point)));
}
