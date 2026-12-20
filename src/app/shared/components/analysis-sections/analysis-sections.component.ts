import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AnalysisNewsItem, AnalysisSection } from '../../../core/sectors/sector-research.models';

/**
 * The parts of an AI analysis that the editable prompt asks for and the fixed cards cannot hold (a title with text,
 * bullets and an optional table), then the news the server found with its links. The prompt decides what appears here,
 * so a new part needs no change in the app. Figures are estimates; news links come from the news source, not the AI.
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
          @for (item of news(); track item.url) {
            <li>
              <a [href]="item.url" target="_blank" rel="noopener noreferrer">{{ item.headline }}</a>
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
        <p class="note">Links come from the news source, not from the AI.</p>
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
      .news a {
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
