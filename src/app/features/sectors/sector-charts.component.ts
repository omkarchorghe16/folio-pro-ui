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
      <section class="card research-card wide">
        <h3>Market size <small>{{ content().marketSize.unit }}</small></h3>
        <ol class="column-chart">
          @for (bar of marketBars(); track bar.label) {
            <li [class.forecast]="bar.forecast">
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
      <section class="card research-card">
        <h3>Segment share</h3>
        <app-donut-chart [segments]="content().segments" />
      </section>
    }
    @if (growthBars().length) {
      <section class="card research-card">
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
    .column-chart { display:flex; align-items:stretch; gap:8px; height:220px; margin:0; padding:0; overflow-x:auto; list-style:none; }
    .column-chart li { display:flex; flex:1; flex-direction:column; align-items:center; gap:5px; min-width:46px; }
    .column-value,.column-label { font-size:.66rem; white-space:nowrap; }
    .column-label,.chart-note { color:var(--muted); }
    .column-track { display:flex; flex:1; align-items:flex-end; width:100%; max-width:46px; }
    .column-bar { width:100%; min-height:2px; border-radius:4px 4px 0 0; background:var(--primary); }
    .forecast .column-bar { background:repeating-linear-gradient(45deg,var(--primary) 0 4px,transparent 4px 7px); border:1px solid var(--primary); }
    .chart-note { margin:8px 0 0; font-size:.66rem; }
    .row-chart { display:grid; flex:1; gap:8px; min-width:180px; margin:0; padding:0; list-style:none; font-size:.74rem; }
    .row-chart li { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) 48px; align-items:center; gap:10px; }
    .row-chart strong { text-align:right; }
    .row-track { height:8px; border-radius:99px; background:var(--panel-raised); }
    .row-bar { display:block; height:100%; border-radius:99px; background:var(--positive); }
    .falling .row-bar { background:var(--negative); }
  `],
})
export class SectorChartsComponent {
  readonly content = input.required<SectorAnalysisContent>();
  readonly marketBars = computed(() => toMarketSizeBars(this.content().marketSize.points));
  readonly growthBars = computed(() => toGrowthBars(this.content().industries));
}
