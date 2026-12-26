import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface DataColumn {
  key: string;
  label: string;
  /** Right-align numbers. */
  numeric?: boolean;
}

/** A plain read-only table: a hidden caption for screen readers, column headers, the first column as the row header. Cells are text. */
@Component({
  selector: 'app-data-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card scroll" tabindex="0" role="group" [attr.aria-label]="caption()">
      <table>
        <caption class="visually-hidden">
          {{
            caption()
          }}
        </caption>
        <thead>
          <tr>
            @for (column of columns(); track column.key) {
              <th scope="col" [class.numeric]="column.numeric">{{ column.label }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr>
              @for (column of columns(); track column.key; let first = $first) {
                @if (first) {
                  <th scope="row">{{ cell(row, column.key) }}</th>
                } @else {
                  <td [class.numeric]="column.numeric">{{ cell(row, column.key) }}</td>
                }
              }
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="columns().length" class="none">{{ emptyText() }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .scroll {
      overflow-x: auto;
      padding: 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--text-sm);
    }
    th,
    td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--color-border);
      text-align: left;
      vertical-align: top;
    }
    thead th {
      color: var(--color-text-muted);
      font-weight: 600;
    }
    tbody th {
      font-weight: 600;
    }
    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .none {
      color: var(--color-text-muted);
      text-align: center;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class DataTableComponent {
  readonly caption = input.required<string>();
  readonly columns = input.required<readonly DataColumn[]>();
  readonly rows = input.required<readonly object[]>();
  readonly emptyText = input('Nothing to show.');

  cell(row: object, key: string): unknown {
    return (row as Record<string, unknown>)[key] ?? '—';
  }
}
