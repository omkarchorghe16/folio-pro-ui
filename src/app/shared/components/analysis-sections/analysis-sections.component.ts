import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AnalysisNewsItem, AnalysisSection } from '../../../core/sectors/sector-research.models';

/**
 * The parts of an AI analysis that the editable prompt asks for and the fixed cards cannot hold (a title with text,
 * bullets and an optional table), then the news the server found (headline, publisher and date, no links). The prompt decides what appears here,
 * so a new part needs no change in the app. Figures are estimates.
 */
@Component({
  selector: 'app-analysis-sections',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (section of sections(); track $index) {
      <section class="card research-card extra-section">
        <h4>{{ section.title }}</h4>
        @if (section.text) {
          <p>{{ section.text }}</p>
        }
        @if (section.bullets.length) {
          <ul class="plain">
            @for (bullet of section.bullets; track $index) {
              <li>{{ bullet }}</li>
            }
          </ul>
        }
        @if (section.rows.length) {
          <div class="table-scroll">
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
                @for (row of section.rows; track $index) {
                  <tr>
                    @for (cell of row.cells; track $index) {
                      <td>{{ cell || '—' }}</td>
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
      .table-scroll {
        overflow-x: auto;
      }
    `,
  ],
})
export class AnalysisSectionsComponent {
  readonly sections = input<AnalysisSection[]>([]);
  readonly news = input<AnalysisNewsItem[]>([]);
  readonly newsTitle = input('Latest news');
}
