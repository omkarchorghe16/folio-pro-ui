import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorSegment } from '../../core/sectors/sector-research.models';
import { toDonutLegend, toDonutSlices } from './sector-charts';

/** Shares of a whole as a donut with a legend that carries the figures. */
@Component({
  selector: 'app-donut-chart',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- One part alone is the whole: its line says it. -->
    @if (slices().length > 1) {
      <svg viewBox="0 0 42 42" aria-hidden="true">
        @for (slice of slices(); track $index) {
          <circle
            cx="21"
            cy="21"
            r="15.915"
            fill="none"
            [attr.stroke]="slice.color"
            [attr.stroke-dasharray]="slice.dash"
            [attr.stroke-dashoffset]="slice.offset"
          >
            <title>{{ slice.name }}: {{ slice.sharePercent | number: '1.0-1' }}%</title>
          </circle>
        }
        @if (largest(); as top) {
          <text x="21" y="21.5" text-anchor="middle">{{ top.sharePercent | number: '1.0-0' }}%</text>
          <text class="caption" x="21" y="27" text-anchor="middle">largest</text>
        }
      </svg>
    }
    <ul>
      @for (item of legend(); track $index) {
        <li>
          <span class="swatch" [style.background]="item.color"></span>{{ item.name }}
          <strong>{{ item.sharePercent === null ? '—' : (item.sharePercent | number: '1.0-1') + '%' }}</strong>
        </li>
      }
    </ul>
  `,
  styleUrl: './donut-chart.component.scss',
})
export class DonutChartComponent {
  readonly segments = input.required<SectorSegment[]>();
  readonly slices = computed(() => toDonutSlices(this.segments()));
  readonly legend = computed(() => toDonutLegend(this.segments()));
  /** Shown in the middle of the ring. */
  readonly largest = computed(() => [...this.slices()].sort((first, second) => second.sharePercent - first.sharePercent)[0]);
}
