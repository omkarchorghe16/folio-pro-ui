import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorSegment } from '../../core/models/sector-research.models';
import { toDonutSlices } from './sector-charts';

/** Shares of a whole as a donut with a legend that carries the figures. */
@Component({
  selector: 'app-donut-chart',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 42 42" aria-hidden="true">
      @for (slice of slices(); track $index) {
        <circle cx="21" cy="21" r="15.915" fill="none" stroke-width="6" [attr.stroke]="slice.color"
          [attr.stroke-dasharray]="slice.dash" [attr.stroke-dashoffset]="slice.offset"/>
      }
    </svg>
    <ul>
      @for (slice of slices(); track $index) {
        <li><span class="swatch" [style.background]="slice.color"></span>{{ slice.name }}
          <strong>{{ slice.sharePercent | number:'1.0-1' }}%</strong></li>
      }
    </ul>
  `,
  styles: [`
    :host { display:flex; flex-wrap:wrap; align-items:center; gap:18px; }
    svg { width:140px; height:140px; }
    ul { display:grid; flex:1; gap:8px; min-width:180px; margin:0; padding:0; list-style:none; font-size:.74rem; }
    li { display:flex; align-items:center; gap:7px; }
    strong { margin-left:auto; }
    .swatch { flex-shrink:0; width:9px; height:9px; border-radius:2px; }
  `],
})
export class DonutChartComponent {
  readonly segments = input.required<SectorSegment[]>();
  readonly slices = computed(() => toDonutSlices(this.segments()));
}
