import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SectorAnalysisContent, TickerCheck } from '../../core/models/sector-research.models';
import { SectorChartsComponent } from './sector-charts.component';
import { SectorCompetitionComponent } from './sector-competition.component';
import { SectorOutlookComponent } from './sector-outlook.component';
import { TickerBadgeComponent } from './ticker-badge.component';

const OUTLOOKS = { POSITIVE: '▲ Positive', NEUTRAL: '● Neutral', NEGATIVE: '▼ Negative' } as const;

/** Draws one analysis. Every value is bound as text; sections without data are left out. Styles: styles.scss. */
@Component({
  selector: 'app-sector-analysis-view',
  standalone: true,
  imports: [SectorChartsComponent, SectorCompetitionComponent, SectorOutlookComponent, TickerBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="section-overview" class="card research-card wide overview">
      <h3>Overview</h3>
      <p>{{ content().summary }}</p>
      @if (content().businessModel) { <h4>How it makes money</h4><p>{{ content().businessModel }}</p> }
    </section>
    @if (content().keyMetrics.length) {
      <dl class="metric-tiles wide">
        @for (metric of content().keyMetrics; track $index) {
          <div class="card"><dt>{{ metric.label }}</dt><dd>{{ metric.value }}</dd>
            @if (metric.note) { <dd class="tile-note">{{ metric.note }}</dd> }</div>
        }
      </dl>
    }
    <app-sector-charts [content]="content()" />
    @if (content().industries.length) {
      <section id="section-industries" class="card research-card wide">
        <h3>Industries in this sector</h3>
        <ul class="item-grid">
          @for (industry of content().industries; track $index) {
            <li class="industry" [attr.data-outlook]="industry.outlook">
              <h4>@if (reportName(industry.name); as name) {
                <button type="button" class="industry-link" (click)="openIndustry.emit(name)"
                  [attr.aria-label]="'Open the ' + name + ' industry report'">{{ industry.name }} →</button>
              } @else { {{ industry.name }} }</h4>
              <p>{{ industry.description || '—' }}</p>
              <span class="outlook" [attr.data-outlook]="industry.outlook">{{ outlooks[industry.outlook] }}</span></li>
          }
        </ul>
      </section>
    }
    @if (content().valueChain.length) {
      <section id="section-value-chain" class="card research-card wide" data-narration="skip">
        <h3>Value chain</h3>
        <ol class="value-chain">
          @for (stage of content().valueChain; track $index) {
            <li><h4>{{ stage.stage }}</h4><p>{{ stage.description }}</p>
              @if (stage.players.length) { <p class="players">{{ stage.players.join(' · ') }}</p> }</li>
          }
        </ol>
      </section>
    }
    @if (content().companies.length) {
      <section id="section-companies" class="card research-card wide">
        <h3>Leading companies</h3>
        <div class="table-wrap"><table>
          <thead><tr><th scope="col">Company</th><th scope="col">Ticker</th><th scope="col">Role</th></tr></thead>
          <tbody>
            @for (company of content().companies; track $index) {
              <tr><td>{{ company.name }}</td><td><app-ticker-badge [name]="company.name" [symbol]="company.symbol" [checks]="tickerChecks()" /></td><td>{{ company.role || '—' }}</td></tr>
            }
          </tbody>
        </table></div>
        @if (tickerChecks().length) {
          <p class="research-note ticker-note" data-narration="skip">Tickers are compared with the official symbol list: ✓ matches, ⚠ belongs to
            another company, ? not listed. Only the name and ticker are checked, not the figures.</p>
        }
      </section>
    }
    @for (list of pointLists(); track list.title) {
      <section class="card research-card" [attr.data-tone]="list.tone" [attr.id]="$first ? 'section-drivers' : null">
        <h3>{{ list.title }}</h3>
        <ul class="point-list">
          @for (point of list.points; track $index) { <li><h4>{{ point.title }}</h4><p>{{ point.detail }}</p></li> }
        </ul>
      </section>
    }
    @if (quadrants().length) {
      <section class="card research-card wide" [attr.id]="pointLists().length ? null : 'section-drivers'">
        <h3>SWOT</h3>
        <div class="swot-grid">
          @for (quadrant of quadrants(); track quadrant.title) {
            <div [attr.data-quadrant]="quadrant.title"><h4>{{ quadrant.title }}</h4><ul>@for (text of quadrant.texts; track $index) { <li>{{ text }}</li> }</ul></div>
          }
        </div>
      </section>
    }
    @if (content().developments.length) {
      <section id="section-developments" class="card research-card wide">
        <h3>Policy and developments</h3>
        <ol class="timeline">
          @for (event of content().developments; track $index) {
            <li><span class="eyebrow">{{ event.period || '—' }}</span><h4>{{ event.title }}</h4><p>{{ event.detail }}</p></li>
          }
        </ol>
      </section>
    }
    @if (content().competition; as competition) {
      <app-sector-competition [data]="competition" [tickerChecks]="tickerChecks()" />
    }
    @if (content().outlook; as outlook) { <app-sector-outlook [data]="outlook" /> }
  `,
})
export class SectorAnalysisViewComponent {
  readonly content = input.required<SectorAnalysisContent>();
  readonly industryNames = input<readonly string[]>([]);
  readonly tickerChecks = input<readonly TickerCheck[]>([]);
  readonly openIndustry = output<string>();
  readonly outlooks = OUTLOOKS;

  /** The saved industry of this name, which has its own report; null when there is none. */
  reportName(name: string): string | null {
    const wanted = name.trim().toLowerCase();
    return this.industryNames().find((saved) => saved.toLowerCase() === wanted) ?? null;
  }

  readonly pointLists = computed(() => [
    { title: 'Growth drivers', tone: 'good', points: this.content().growthDrivers },
    { title: 'Risks', tone: 'bad', points: this.content().risks },
  ].filter((list) => list.points.length));

  readonly quadrants = computed(() => {
    const swot = this.content().swot;
    return [
      { title: 'Strengths', texts: swot.strengths },
      { title: 'Weaknesses', texts: swot.weaknesses },
      { title: 'Opportunities', texts: swot.opportunities },
      { title: 'Threats', texts: swot.threats },
    ].filter((quadrant) => quadrant.texts.length);
  });
}
