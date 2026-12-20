import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorAnalysisContent } from '../../core/sectors/sector-research.models';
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
        <h3>
          Market size <small>{{ content().marketSize.unit }}</small>
        </h3>
        <ol class="column-chart">
          @for (bar of marketBars(); track bar.label) {
            <li
              [class.forecast]="bar.forecast"
              [title]="bar.label + ': ' + (bar.value | number: '1.0-1') + (bar.forecast ? ' (forecast)' : '')"
            >
              <span class="column-value">{{ bar.value | number: '1.0-1' }}</span>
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
              <strong>{{ bar.value | number: '1.0-1' }}%</strong>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styleUrl: './sector-charts.component.scss',
})
export class SectorChartsComponent {
  readonly content = input.required<SectorAnalysisContent>();
  readonly marketBars = computed(() => toMarketSizeBars(this.content().marketSize.points));
  readonly growthBars = computed(() => toGrowthBars(this.content().industries));
}
