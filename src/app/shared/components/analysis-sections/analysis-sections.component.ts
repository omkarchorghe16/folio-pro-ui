import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AnalysisNewsItem, AnalysisSection } from '../../../core/sectors/sector-research.models';
import { toneOfTitle, toneOfWord } from '../../utils/analysis-tone';
import { columnBars } from './column-bars';
import { ReadingStage, stageOf } from './reading-stage';

/**
 * The parts of an AI analysis that the editable prompt asks for and the fixed cards cannot hold (a title with text,
 * bullets and an optional table), then the news the server found (headline, publisher and date, no links). The prompt decides what appears here,
 * so a new part needs no change in the app. Figures are estimates. With `stage`, only the parts of that reading stage are shown, so a page
 * places each beside the fixed cards it belongs to.
 */
@Component({
  selector: 'app-analysis-sections',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (section of charted(); track $index) {
      <section class="card research-card extra-section">
        <h4>{{ section.title }}</h4>
        @if (section.text) {
          <p>{{ section.text }}</p>
        }
        @if (section.bullets.length) {
          <ul class="plain" [class.tone-block]="section.tone" [attr.data-tone]="section.tone">
            @for (bullet of section.bullets; track $index) {
              <li>{{ bullet }}</li>
            }
          </ul>
        }
        @if (section.rows.length) {
          <div class="table-scroll" tabindex="0" role="group" [attr.aria-label]="section.title + ' table'">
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
      .plain.tone-block {
        padding-left: 28px;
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
      .map((section) => ({ ...section, bars: columnBars(section), tone: toneOfTitle(section.title) })),
  );

  protected readonly toneOf = toneOfWord;
}
