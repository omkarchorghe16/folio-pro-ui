import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface FigureRow {
  label: string;
  /** The figure as the answer wrote it. */
  text: string;
  /** Null draws no bar. */
  value: number | null;
  /** Stands out from the others, such as the company itself among its peers. */
  isOwn?: boolean;
}

/** One measure of several names as bars of one colour; `isColumns` stands the bars up, for years and quarters. */
@Component({
  selector: 'app-figure-bars',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isColumns()) {
      <ul class="columns">
        @for (row of rows(); track $index) {
          <li>
            <strong>{{ row.text }}</strong>
            <span class="tower" aria-hidden="true"><i [class.loss]="(row.value ?? 0) < 0" [style.height.%]="size(row.value)"></i></span>
            <span class="label">{{ row.label }}</span>
          </li>
        }
      </ul>
    } @else {
      <ul>
        @for (row of rows(); track $index) {
          <li>
            <span class="label">{{ row.label }}</span>
            <span class="bar-line">
              <span class="plot" aria-hidden="true">
                @if (row.value !== null) {
                  <i
                    class="bar"
                    [class.loss]="row.value < 0"
                    [attr.data-series]="row.value < 0 ? null : hasOwn() && !row.isOwn ? 1 : 0"
                    [style.width.%]="size(row.value)"
                  ></i>
                }
              </span>
              <strong>{{ row.text }}</strong>
            </span>
          </li>
        }
      </ul>
    }
  `,
  styleUrls: ['./bar-rows.scss'],
  styles: [
    `
      .bar-line {
        grid-template-columns: minmax(0, 1fr) minmax(76px, max-content);
      }
      .bar.loss {
        border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      }
      .columns {
        display: flex;
        gap: var(--space-3);
        overflow-x: auto;
      }
      .columns li {
        display: flex;
        flex: 1 0 64px;
        flex-direction: column;
        gap: 6px;
        max-width: 120px;
        text-align: center;
      }
      .tower {
        display: flex;
        align-items: flex-end;
        justify-content: center;
        height: 130px;
        border-bottom: 1px solid var(--color-text-muted);
      }
      .tower i {
        width: 24px;
        min-height: 2px;
        border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        background: var(--color-primary);
      }
      .tower i.loss {
        background: var(--color-negative);
      }
    `,
  ],
})
export class FigureBarsComponent {
  readonly rows = input.required<readonly FigureRow[]>();
  readonly isColumns = input(false);

  protected readonly hasOwn = computed(() => this.rows().some((row) => row.isOwn));
  private readonly largest = computed(() => Math.max(0, ...this.rows().map((row) => Math.abs(row.value ?? 0))) || 1);

  protected size(value: number | null): number {
    return (Math.abs(value ?? 0) / this.largest()) * 100;
  }
}
