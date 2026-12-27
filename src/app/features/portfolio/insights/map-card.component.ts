import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatShare, formatSignedPercent } from '../../dashboard/dashboard-format';
import { ValuedHolding, layOutMap } from './insight-calculations';

/** Width by height of the map, the same as in the styles. */
const ASPECT = 2;
/** A gain or loss of this many percent, or more, has the full colour. */
const FULL_COLOR_AT = 25;

/** Every holding as a box: its area is the value, its colour the gain or loss. */
@Component({
  selector: 'app-map-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="map-heading">
      <h3 id="map-heading">Portfolio map</h3>
      <p>The larger the box, the more money is in it. Green is a gain, red a loss, and stronger means more.</p>
      <ul class="map">
        @for (tile of tiles(); track tile.item.symbol) {
          <li
            [title]="tile.text"
            [style.left.%]="tile.left"
            [style.top.%]="tile.top"
            [style.width.%]="tile.width"
            [style.height.%]="tile.height"
          >
            <span class="box" [style.background]="tile.color" aria-hidden="true">
              @if (tile.width > 9 && tile.height > 12) {
                <strong>{{ tile.item.symbol }}</strong>
                @if (tile.width > 13 && tile.height > 22) {
                  <span>{{ percent(tile.item.profitPercent) }}</span>
                }
              }
            </span>
            <span class="visually-hidden">{{ tile.text }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styleUrl: './insight-card.scss',
  styles: `
    .map {
      position: relative;
      display: block;
      aspect-ratio: 2;
    }
    .map li {
      position: absolute;
      padding: 1px;
    }
    .box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      overflow: hidden;
      border-radius: var(--radius-sm);
      color: var(--color-text-strong);
      font-size: 0.72rem;
    }
    .box strong {
      color: inherit;
    }
  `,
})
export class MapCardComponent {
  readonly holdings = input.required<readonly ValuedHolding[]>();

  protected readonly percent = formatSignedPercent;
  protected readonly tiles = computed(() =>
    layOutMap(this.holdings(), ASPECT).map((tile) => {
      const { symbol, share, profitPercent } = tile.item;
      return {
        ...tile,
        text: `${symbol}: ${formatShare(share)} of the value, ${formatSignedPercent(profitPercent)}`,
        color: colorOf(profitPercent ?? 0),
      };
    }),
  );
}

/** Kept under half strength, so that the text stays readable in both themes. */
function colorOf(profitPercent: number): string {
  const strength = Math.min(Math.abs(profitPercent) / FULL_COLOR_AT, 1) * 45;
  return `color-mix(in srgb, var(--color-${profitPercent < 0 ? 'negative' : 'positive'}) ${strength.toFixed(0)}%, var(--color-surface-raised))`;
}
