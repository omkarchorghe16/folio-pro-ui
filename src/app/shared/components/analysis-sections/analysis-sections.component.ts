import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AnalysisNewsItem, AnalysisSection } from '../../../core/sectors/sector-research.models';
import { toneOfTitle, toneOfWord } from '../../utils/analysis-tone';
import { AnalysisTextComponent } from '../analysis-visuals/analysis-text.component';
import { FigureBarsComponent } from '../analysis-visuals/figure-bars.component';
import { PointCardsComponent } from '../analysis-visuals/point-cards.component';
import { ReturnBarsComponent } from '../analysis-visuals/return-bars.component';
import { columnBars } from './column-bars';
import { ReadingStage, stageOf } from './reading-stage';
import { tableChart } from './table-chart';

/**
 * The parts of an AI analysis that the editable prompt asks for and the fixed cards cannot hold (a title with text,
 * bullets and an optional table), then the news the server found (headline, publisher and date, no links). The prompt decides what appears here,
 * so a new part needs no change in the app. A table is drawn first where it can be (`table-chart.ts`): numbered steps as a chain, returns from a
 * zero line, one measure as bars. Figures are estimates. With `stage`, only the parts of that reading stage are shown, so a page
 * places each beside the fixed cards it belongs to.
 */
@Component({
  selector: 'app-analysis-sections',
  standalone: true,
  imports: [AnalysisTextComponent, FigureBarsComponent, PointCardsComponent, ReturnBarsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (section of charted(); track $index) {
      <section class="card research-card extra-section">
        <h4>{{ section.title }}</h4>
        @if (section.text) {
          <app-analysis-text [text]="section.text" />
        }
        @if (section.bullets.length) {
          <app-point-cards
            class="part"
            [points]="section.bullets"
            [kind]="section.tone === 'good' || section.tone === 'bad' ? section.tone : 'note'"
          />
        }
        @if (section.chart; as chart) {
          @switch (chart.kind) {
            @case ('steps') {
              <ol class="value-chain part">
                @for (step of chart.steps; track $index) {
                  <li>
                    <h4>{{ step.title }}</h4>
                    @for (fact of step.facts; track $index) {
                      <p>
                        <small>{{ fact.label }}</small> {{ fact.value }}
                      </p>
                    }
                  </li>
                }
              </ol>
            }
            @case ('returns') {
              <app-return-bars class="part" [rows]="chart.rows" [series]="chart.series" />
            }
            @case ('figures') {
              <p class="measure part">{{ chart.measure }}</p>
              <app-figure-bars [rows]="chart.rows" [isColumns]="chart.isColumns" />
            }
          }
        }
        @if (section.rows.length && !section.chart?.isWhole) {
          <div class="table-scroll part" tabindex="0" role="group" [attr.aria-label]="section.title + ' table'">
            <table class="data-table">
              @if (section.columns.length) {
                <thead>
                  <tr>
                    @for (column of section.columns; track $index) {
                      <th scope="col">{{ column }}</th>
                    }
                  </tr>
                </thead>
              }
              <tbody>
                @for (row of section.rows; track $index; let line = $index) {
                  <tr>
                    @for (cell of row.cells; track $index; let column = $index) {
                      <td>
                        @if (toneOf(cell); as tone) {
                          <span class="tone-chip" [attr.data-tone]="tone">{{ cell }}</span>
                        } @else {
                          {{ cell || '—' }}
                        }
                        @if (section.bars[line]?.[column]; as bar) {
                          <span class="cell-bar" aria-hidden="true"><i [class.loss]="bar.isNegative" [style.width.%]="bar.size"></i></span>
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
    @if (news().length) {
      <section class="card research-card extra-section">
        <h4>{{ newsTitle() }}</h4>
        <ul class="plain news">
          @for (item of news(); track $index) {
            <li>
              <span class="headline">{{ item.headline }}</span>
              <small class="tile-note">
                @if (item.publisher) {
                  {{ item.publisher }}
                }
                @if (item.date) {
                  · {{ item.date }}
                }
              </small>
            </li>
          }
        </ul>
        <p class="note">Headlines come from the news source; check the publisher for the full story.</p>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: contents;
      }
      .plain {
        margin: 0;
        padding-left: 18px;
      }
      .part {
        display: block;
        margin-top: var(--space-4);
      }
      .part.value-chain {
        display: flex;
      }
      .value-chain small {
        display: block;
        color: var(--color-text-muted);
      }
      .extra-section p.measure {
        margin: var(--space-4) 0 var(--space-2);
        color: var(--color-text-muted);
        font-size: var(--text-xs);
      }
      .news {
        list-style: none;
        padding-left: 0;
      }
      .news li {
        padding: 6px 0;
        border-top: 1px solid var(--color-border);
      }
      .news li:first-child {
        border-top: 0;
      }
      .headline {
        margin-right: 6px;
      }
      .cell-bar {
        display: block;
        min-width: 60px;
        height: 6px;
        margin-top: 3px;
      }
      .cell-bar i {
        display: block;
        height: 100%;
        border-radius: var(--radius-sm);
        background: var(--color-primary);
      }
      .cell-bar i.loss {
        background: var(--color-negative);
      }
      .table-scroll {
        overflow-x: auto;
      }
    `,
  ],
})
export class AnalysisSectionsComponent {
  readonly sections = input<AnalysisSection[]>([]);
  readonly stage = input<ReadingStage>();
  readonly news = input<AnalysisNewsItem[]>([]);
  readonly newsTitle = input('Latest news');

  /** Each section with the bars of its numeric table columns. */
  readonly charted = computed(() =>
    this.sections()
      .filter((section) => !this.stage() || stageOf(section.title) === this.stage())
      .map((section) => {
        const bars = columnBars(section);
        const chart = tableChart(section, bars);
        // The column that is drawn above the table has no second bar inside it.
        const inTable =
          chart?.kind === 'figures' ? bars.map((row) => row.map((bar, column) => (column === chart.column ? null : bar))) : bars;
        return { ...section, bars: inTable, chart, tone: toneOfTitle(section.title) };
      }),
  );

  protected readonly toneOf = toneOfWord;
}
