import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorCompetition, TickerCheck } from '../../core/models/sector-research.models';
import { DonutChartComponent } from './donut-chart.component';
import { FORCE_NAMES, LEVEL_NAMES, POSITION_NAMES } from './sector-labels';
import { toCostSegments, toCountryBars } from './sector-charts';
import { TickerBadgeComponent } from './ticker-badge.component';

/** Global landscape, competition, profitability and costs. Styles: styles.scss. */
@Component({
  selector: 'app-sector-competition',
  standalone: true,
  imports: [DecimalPipe, DonutChartComponent, TickerBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p id="section-competition" class="group-title wide" data-group="competition">Competition and global landscape</p>
    @if (countryBars().length) {
      <section class="card research-card wide" data-narration="skip">
        <h3>Share of the world sector by country</h3>
        <ul class="share-bars">
          @for (bar of countryBars(); track $index) {
            <li><span>{{ bar.label }}</span><span class="share-track"><span [style.width.%]="bar.size"></span></span>
              <strong>{{ bar.value | number:'1.0-1' }}%</strong></li>
          }
        </ul>
      </section>
    }
    @if (data().countries.length) {
      <section class="card research-card wide">
        <h3>Global landscape</h3>
        @if (data().globalComparison) { <p>{{ data().globalComparison }}</p> }
        <div class="table-wrap"><table>
          <thead><tr><th scope="col">Country</th><th scope="col">Share</th><th scope="col">Strengths</th>
            <th scope="col">Major companies</th><th scope="col">Trade position</th></tr></thead>
          <tbody>
            @for (country of data().countries; track $index) {
              <tr><th scope="row">{{ country.country }}</th>
                <td>{{ country.sharePercent === null ? '—' : (country.sharePercent | number:'1.0-1') + '%' }}</td>
                <td>{{ country.strengths || '—' }}</td><td>{{ country.companies.join(', ') || '—' }}</td>
                <td>{{ country.tradePosition || '—' }}</td></tr>
            }
          </tbody>
        </table></div>
        @if (data().resourceControl.length) {
          <h4>Who controls key materials and technology</h4>
          <ul class="item-grid">
            @for (control of data().resourceControl; track $index) {
              <li><h4>{{ control.resource }}</h4><p><strong>{{ control.controlledBy || '—' }}</strong></p>
                <p>{{ control.note }}</p></li>
            }
          </ul>
        }
      </section>
    }
    @if (data().fiveForces.length) {
      <section class="card research-card wide">
        <h3>Five Forces</h3>
        @if (data().concentration) { <p>{{ data().concentration }}</p> }
        <ul class="item-grid">
          @for (force of data().fiveForces; track $index) {
            <li><h4>{{ forceNames[force.force] }}</h4>
              <span class="level" [attr.data-level]="force.rating">
                <span class="meter" aria-hidden="true"><i></i><i></i><i></i></span> {{ levelNames[force.rating] }}</span>
              <p>{{ force.reason }}</p></li>
          }
        </ul>
      </section>
    }
    @if (data().competitors.length) {
      <section class="card research-card wide">
        <h3>Competitive positions</h3>
        <div class="table-wrap"><table>
          <thead><tr><th scope="col">Company</th><th scope="col">Position</th><th scope="col">Share</th>
            <th scope="col">Business model</th><th scope="col">Advantage</th><th scope="col">Positive</th>
            <th scope="col">Negative</th></tr></thead>
          <tbody>
            @for (company of data().competitors; track $index) {
              <tr><th scope="row">{{ company.name }}
                <small>@if (company.symbol) {
                  <app-ticker-badge [name]="company.name" [symbol]="company.symbol" [checks]="tickerChecks()" />
                }</small></th>
                <td>@if (company.position) {
                  <span class="position" [attr.data-position]="company.position">{{ positionNames[company.position] }}</span>
                } @else { — }</td>
                <td>@if (company.marketSharePercent !== null) {
                  {{ company.marketSharePercent | number:'1.0-1' }}%
                  <span class="mini-track" aria-hidden="true"><span [style.width.%]="company.marketSharePercent"></span></span>
                } @else { — }</td>
                <td>{{ company.businessModel || '—' }}</td><td>{{ company.advantage || '—' }}</td>
                <td>{{ company.positive || '—' }}</td><td>{{ company.negative || '—' }}</td></tr>
            }
          </tbody>
        </table></div>
      </section>
    }
    @if (data().profitability.length) {
      <section class="card research-card">
        <h3>Typical profitability and finances</h3>
        <dl class="range-list">
          @for (range of data().profitability; track $index) {
            <div><dt>{{ range.metric }}</dt><dd><strong>{{ range.typicalRange }}</strong> {{ range.note }}</dd></div>
          }
        </dl>
      </section>
    }
    @if (costSegments().length || data().pricingPower) {
      <section class="card research-card">
        <h3>Cost structure and pricing power</h3>
        @if (costSegments().length) { <app-donut-chart [segments]="costSegments()" /> }
        @if (data().pricingPower) { <p class="pricing">{{ data().pricingPower }}</p> }
      </section>
    }
  `,
  // The cards join the parent's grid.
  styles: [':host { display:contents; }'],
})
export class SectorCompetitionComponent {
  readonly data = input.required<SectorCompetition>();
  readonly tickerChecks = input<readonly TickerCheck[]>([]);
  readonly forceNames = FORCE_NAMES;
  readonly levelNames = LEVEL_NAMES;
  readonly positionNames = POSITION_NAMES;
  readonly countryBars = computed(() => toCountryBars(this.data().countries));
  readonly costSegments = computed(() => toCostSegments(this.data().costStructure));
}
