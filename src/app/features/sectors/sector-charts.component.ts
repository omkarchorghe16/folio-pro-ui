import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorAnalysisContent } from '../../core/models/sector-research.models';
import { DonutChartComponent } from './donut-chart.component';
import { toGrowthBars, toMarketSizeBars } from './sector-charts';

/** The charts of an analysis: market size by year, segment shares and growth by industry. */
@Component({
  selector: 'app-sector-charts',
  standalone: true,
  imports: [DecimalPipe, DonutChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (marketBars().length) {
      <section id="section-charts" class="card research-card wide">
        <h3>Market size <small>{{ content().marketSize.unit }}</small></h3>
        <ol class="column-chart">
          @for (bar of marketBars(); track bar.label) {
            <li [class.forecast]="bar.forecast" [title]="bar.label + ': ' + (bar.value | number:'1.0-1') + (bar.forecast ? ' (forecast)' : '')">
              <span class="column-value">{{ bar.value | number:'1.0-1' }}</span>
              <span class="column-track"><span class="column-bar" [style.height.%]="bar.size"></span></span>
              <span class="column-label">{{ bar.label }}{{ bar.forecast ? ' F' : '' }}</span>
            </li>
          }
        </ol>
        <p class="chart-note">F: forecast (hatched).</p>
      </section>
    }
    @if (content().segments.length) {
      <section class="card research-card" [attr.id]="marketBars().length ? null : 'section-charts'">
        <h3>Segment share</h3>
        <app-donut-chart [segments]="content().segments" />
      </section>
    }
    @if (growthBars().length) {
      <section class="card research-card" [attr.id]="marketBars().length || content().segments.length ? null : 'section-charts'">
        <h3>Expected yearly growth by industry</h3>
        <ul class="row-chart">
          @for (bar of growthBars(); track $index) {
            <li [class.falling]="bar.value < 0">
              <span>{{ bar.label }}</span>
              <span class="row-track"><span class="row-bar" [style.width.%]="bar.size"></span></span>
              <strong>{{ bar.value | number:'1.0-1' }}%</strong>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: [`
    :host { display:contents; }
    .column-chart { display:flex; align-items:stretch; gap:8px; height:240px; margin:0; padding:0; overflow-x:auto; list-style:none; background:repeating-linear-gradient(to top,transparent 0 47px,#ffffff0d 47px 48px); font-variant-numeric:tabular-nums; }
    .column-chart li { display:flex; flex:1; flex-direction:column; align-items:center; gap:5px; min-width:46px; }
    .column-value { font-size:.74rem; font-weight:600; white-space:nowrap; }
    .column-label { color:var(--muted); font-size:.72rem; white-space:nowrap; }
    .column-track { display:flex; flex:1; align-items:flex-end; width:100%; max-width:46px; }
    .column-bar { width:100%; min-height:2px; border-radius:4px 4px 0 0; background:linear-gradient(#5aa0f2,#2a6fc4); transform-origin:bottom; animation:rise .6s ease-out; }
    li:hover .column-bar { filter:brightness(1.2); }
    .forecast .column-bar { background:repeating-linear-gradient(45deg,#3987e5 0 4px,#3987e533 4px 8px); border:1px solid #3987e5; }
    .chart-note { margin:8px 0 0; color:var(--muted); font-size:.72rem; }
    .row-chart { display:grid; gap:10px; margin:0; padding:0; list-style:none; font-size:.8rem; font-variant-numeric:tabular-nums; }
    .row-chart li { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) 52px; align-items:center; gap:10px; }
    .row-chart strong { text-align:right; }
    .row-track { height:10px; border-radius:99px; background:#ffffff0d; }
    .row-bar { display:block; height:100%; border-radius:99px; background:#3987e5; transform-origin:left; animation:grow .6s ease-out; }
    .falling .row-bar { background:#e66767; }
    @keyframes rise { from { transform:scaleY(0); } }
    @keyframes grow { from { transform:scaleX(0); } }
    @media(prefers-reduced-motion:reduce) { .column-bar,.row-bar { animation:none; } }
  `],
})
export class SectorChartsComponent {
  readonly content = input.required<SectorAnalysisContent>();
  readonly marketBars = computed(() => toMarketSizeBars(this.content().marketSize.points));
  readonly growthBars = computed(() => toGrowthBars(this.content().industries));
}
