import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorOutlook } from '../../core/models/sector-research.models';
import {
  BUCKET_NAMES, CYCLE_NAMES, DIRECTION_NAMES, LEVELS, LEVEL_NAMES, NATURE_NAMES, STAGES, STAGE_NAMES,
} from './sector-labels';

/** Life cycle, demand, regulation, opportunities, risk map and the closing assessment. Styles: styles.scss. */
@Component({
  selector: 'app-sector-outlook',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p id="section-outlook" class="group-title wide" data-group="outlook">Outlook</p>
    @if (data().lifeCycle; as cycle) {
      <section class="card research-card">
        <h3>Life cycle</h3>
        <ol class="stage-track">
          @for (stage of stages; track stage) {
            <li [attr.aria-current]="stage === cycle.stage ? 'step' : null">{{ stageNames[stage] }}</li>
          }
        </ol>
        @if (cycle.nature) { <p><strong>{{ natureNames[cycle.nature] }}</strong></p> }
        <p>{{ cycle.reason }}</p>
      </section>
    }
    @if (data().cyclePosition; as position) {
      <section class="card research-card">
        <h3>Position in the economic cycle</h3>
        <p><strong>{{ cycleNames[position.position] }}</strong></p>
        <p>{{ position.reason }}</p>
      </section>
    }
    @if (data().demandDrivers.length) {
      <section class="card research-card wide">
        <h3>Demand drivers</h3>
        <ul class="item-grid">
          @for (driver of data().demandDrivers; track $index) {
            <li [attr.data-effect]="driver.direction"><h4>{{ driver.driver }}</h4>
              <span class="effect">{{ directionNames[driver.direction] }} · {{ levelNames[driver.impact] }} impact</span>
              <p>{{ driver.detail }}</p></li>
          }
        </ul>
      </section>
    }
    @if (data().regulation.length) {
      <section class="card research-card wide">
        <h3>Regulation and macro environment</h3>
        @if (data().regulators.length) { <p><strong>Regulators:</strong> {{ data().regulators.join(', ') }}</p> }
        <ul class="item-grid">
          @for (rule of data().regulation; track $index) {
            <li [attr.data-effect]="rule.effect"><h4>{{ rule.topic }}</h4>
              <span class="effect">{{ directionNames[rule.effect] }}</span><p>{{ rule.detail }}</p></li>
          }
        </ul>
      </section>
    }
    @if (data().opportunities.length) {
      <section class="card research-card wide">
        <h3>Opportunities</h3>
        <div class="column-grid">
          @for (bucket of buckets(); track bucket.name) {
            <div><h4>{{ bucket.name }}</h4>
              <ul>@for (item of bucket.items; track $index) { <li><strong>{{ item.title }}</strong> {{ item.detail }}</li> }
                @empty { <li>—</li> }</ul></div>
          }
        </div>
      </section>
    }
    @if (data().riskMap.length) {
      <section class="card research-card wide">
        <h3>Risk map</h3>
        <div class="column-grid">
          @for (column of riskColumns(); track column.level) {
            <div class="risk-column" [attr.data-level]="column.level"><h4>{{ levelNames[column.level] }} risk</h4>
              <ul>@for (risk of column.risks; track $index) { <li><strong>{{ risk.risk }}</strong> {{ risk.detail }}</li> }
                @empty { <li>—</li> }</ul></div>
          }
        </div>
      </section>
    }
    @if (data().verdict; as verdict) {
      <section class="card research-card wide verdict">
        <h3>Sector dashboard <small>AI opinion on the sector, not investment advice</small></h3>
        <dl class="range-list">
          <div><dt>Sector attractiveness</dt><dd><span class="rating" [attr.data-level]="verdict.attractiveness">{{ levelNames[verdict.attractiveness] }}</span></dd></div>
          <div><dt>Competitive intensity</dt><dd><span class="rating" [attr.data-level]="verdict.competitiveIntensity">{{ levelNames[verdict.competitiveIntensity] }}</span></dd></div>
          <div><dt>Long-term opportunity</dt><dd><span class="rating" [attr.data-level]="verdict.longTermOpportunity">{{ levelNames[verdict.longTermOpportunity] }}</span></dd></div>
          <div><dt>Biggest growth driver</dt><dd>{{ verdict.biggestDriver || '—' }}</dd></div>
          <div><dt>Biggest risk</dt><dd>{{ verdict.biggestRisk || '—' }}</dd></div>
        </dl>
        <p>{{ verdict.reasoning }}</p>
      </section>
    }
  `,
  // The cards join the parent's grid.
  styles: [':host { display:contents; }'],
})
export class SectorOutlookComponent {
  readonly data = input.required<SectorOutlook>();
  readonly stages = STAGES;
  readonly stageNames = STAGE_NAMES;
  readonly natureNames = NATURE_NAMES;
  readonly cycleNames = CYCLE_NAMES;
  readonly directionNames = DIRECTION_NAMES;
  readonly levelNames = LEVEL_NAMES;

  readonly buckets = computed(() => Object.entries(BUCKET_NAMES).map(([bucket, name]) => ({
    name, items: this.data().opportunities.filter((item) => item.bucket === bucket),
  })));

  /** High first. */
  readonly riskColumns = computed(() => [...LEVELS].reverse().map((level) => ({
    level, risks: this.data().riskMap.filter((risk) => risk.level === level),
  })));
}
