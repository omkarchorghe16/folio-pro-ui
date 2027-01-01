import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface ReturnRow {
  label: string;
  /** One percentage for each series; null when it is not given. */
  values: (number | null)[];
}

/**
 * Returns by period as bars from one zero line: gains to the right, losses to the left. One series is green and red; with
 * a benchmark or category beside it each series has its own colour and a legend.
 */
@Component({
  selector: 'app-return-bars',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (series().length > 1) {
      <p class="legend">
        @for (name of series(); track $index) {
          <span><i [attr.data-series]="$index"></i>{{ name }}</span>
        }
      </p>
    }
    <ul>
      @for (row of rows(); track $index) {
        <li>
          <span class="label">{{ row.label }}</span>
          <span class="bars">
            @for (value of row.values; track $index) {
              <span class="bar-line">
                <span class="plot" aria-hidden="true">
                  <i class="zero" [style.left.%]="scale().zero"></i>
                  @if (value !== null) {
                    <i
                      class="bar"
                      [class.loss]="value < 0"
                      [attr.data-series]="row.values.length > 1 ? $index : null"
                      [style.left.%]="start(value)"
                      [style.width.%]="(abs(value) / scale().span) * 100"
                    ></i>
                  }
                </span>
                <strong>{{ text(value) }}</strong>
              </span>
            }
          </span>
        </li>
      }
    </ul>
  `,
  styleUrl: './bar-rows.scss',
})
export class ReturnBarsComponent {
  readonly rows = input.required<readonly ReturnRow[]>();
  readonly series = input<readonly string[]>([]);

  protected readonly abs = Math.abs;
  protected readonly scale = computed(() => {
    const values = this.rows().flatMap((row) => row.values.filter((value) => value !== null));
    const low = Math.min(0, ...values);
    const span = Math.max(0, ...values) - low || 1;
    return { low, span, zero: (-low / span) * 100 };
  });

  protected start(value: number): number {
    return ((Math.min(value, 0) - this.scale().low) / this.scale().span) * 100;
  }

  protected text(value: number | null): string {
    return value === null ? '—' : `${value > 0 ? '+' : ''}${Number(value.toFixed(2))}%`;
  }
}
