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
        <circle cx="21" cy="21" r="15.915" fill="none" [attr.stroke]="slice.color"
          [attr.stroke-dasharray]="slice.dash" [attr.stroke-dashoffset]="slice.offset">
          <title>{{ slice.name }}: {{ slice.sharePercent | number:'1.0-1' }}%</title>
        </circle>
      }
      @if (largest(); as top) {
        <text x="21" y="21.5" text-anchor="middle">{{ top.sharePercent | number:'1.0-0' }}%</text>
        <text class="caption" x="21" y="27" text-anchor="middle">largest</text>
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
    svg { width:160px; height:160px; }
    circle { stroke-width:6; transition:stroke-width .15s; }
    circle:hover { stroke-width:7.5; }
    text { fill:var(--text); font-size:6.5px; font-weight:700; }
    .caption { fill:var(--muted); font-size:3.6px; font-weight:500; }
    ul { display:grid; flex:1; gap:9px; min-width:180px; margin:0; padding:0; list-style:none; font-size:.8rem; font-variant-numeric:tabular-nums; }
    li { display:flex; align-items:center; gap:7px; }
    strong { margin-left:auto; }
    .swatch { flex-shrink:0; width:11px; height:11px; border-radius:3px; }
  `],
})
export class DonutChartComponent {
  readonly segments = input.required<SectorSegment[]>();
  readonly slices = computed(() => toDonutSlices(this.segments()));
  /** Shown in the middle of the ring. */
  readonly largest = computed(() => [...this.slices()].sort((first, second) => second.sharePercent - first.sharePercent)[0]);
}
