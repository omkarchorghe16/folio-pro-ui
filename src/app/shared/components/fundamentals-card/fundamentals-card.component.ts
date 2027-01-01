import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FundamentalsContent } from '../../../core/sectors/sector-research.models';

import { AnalysisTone } from '../../utils/analysis-tone';
import { AnalysisTextComponent } from '../analysis-visuals/analysis-text.component';
import { shareOf } from '../analysis-visuals/figure-text';
import { LevelMeterComponent } from '../analysis-visuals/level-meter.component';

const TONE_OF_RATING: Readonly<Record<string, AnalysisTone>> = { STRONG: 'good', AVERAGE: 'mid', WEAK: 'bad' };

/** The numbers of an AI analysis as a scorecard: one panel for each rated group, its rating as a meter, with the model's overall reading. Figures are estimates. */
@Component({
  selector: 'app-fundamentals-card',
  standalone: true,
  imports: [AnalysisTextComponent, LevelMeterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = fundamentals();
    @if (data && (data.groups.length || data.assessment)) {
      <section class="card research-card fundamentals">
        <h4>{{ title() }}</h4>
        @if (data.asOf) {
          <p class="as-of">Figures as of {{ data.asOf }}. Estimates: check them against the source.</p>
        }
        <div class="groups">
          @for (group of groups(); track $index) {
            <div class="group" [attr.data-tone]="group.tone">
              <div class="group-head">
                <strong>{{ group.name }}</strong>
                @if (group.tone) {
                  <app-level-meter [level]="group.rating" [tone]="group.tone" />
                }
              </div>
              <dl>
                @for (item of group.metrics; track $index) {
                  <div>
                    <dt>{{ item.label }}</dt>
                    <dd>
                      <strong>{{ item.value }}</strong>
                      @if (item.share !== null) {
                        <span class="track" aria-hidden="true"><i [style.width.%]="item.share"></i></span>
                      }
                    </dd>
                    @if (item.note) {
                      <dd class="note">{{ item.note }}</dd>
                    }
                  </div>
                }
              </dl>
            </div>
          }
        </div>
        @if (data.assessment) {
          <app-analysis-text class="assessment" [text]="data.assessment" />
        }
      </section>
    }
  `,
  styles: [
    `
      .as-of {
        margin: 0 0 8px;
        color: var(--color-text-muted);
        font-size: 12px;
      }
      .groups {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
        gap: var(--space-3);
      }
      .group {
        --tone: var(--color-border);
        padding: var(--space-4);
        border: 1px solid var(--color-border);
        border-top: 3px solid var(--tone);
        border-radius: var(--radius-md);
        background: var(--color-surface-raised);
      }
      .group[data-tone='good'] {
        --tone: var(--color-positive);
      }
      .group[data-tone='mid'] {
        --tone: var(--color-accent);
      }
      .group[data-tone='bad'] {
        --tone: var(--color-negative);
      }
      .group-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-2);
        margin-bottom: var(--space-2);
        font-size: var(--text-md);
      }
      dl {
        margin: 0;
      }
      dl > div {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, auto);
        gap: 2px var(--space-3);
        padding: var(--space-2) 0;
        border-top: 1px solid var(--color-border);
      }
      dt {
        color: var(--color-text-muted);
        font-size: var(--text-sm);
      }
      dd {
        margin: 0;
        color: var(--color-text-strong);
        font-size: var(--text-md);
        text-align: right;
      }
      dd.note {
        grid-column: 1 / -1;
        color: var(--color-text-muted);
        font-size: var(--text-xs);
        text-align: left;
      }
      .track {
        display: block;
        width: 96px;
        height: 5px;
        margin: 4px 0 0 auto;
        border-radius: var(--radius-pill);
        background: color-mix(in srgb, var(--color-primary) 18%, transparent);
      }
      .track i {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: var(--color-primary);
      }
      .assessment {
        margin-top: var(--space-4);
      }
    `,
  ],
})
export class FundamentalsCardComponent {
  readonly fundamentals = input<FundamentalsContent | null | undefined>(null);
  readonly title = input('Fundamentals');

  protected readonly groups = computed(() =>
    (this.fundamentals()?.groups ?? []).map((group) => ({
      ...group,
      tone: TONE_OF_RATING[group.rating] ?? null,
      metrics: group.metrics.map((metric) => ({ ...metric, share: shareOf(metric.label, metric.value) })),
    })),
  );
}
