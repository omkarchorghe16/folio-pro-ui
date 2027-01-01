import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Currency } from '../../../core/portfolio/portfolio-entries.models';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { MISSING, formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { FundSlice } from './fund-calculations';

const SLICES_SHOWN = 8;

/** One way to split what is held, as ranked bars. A line opens to the funds, or the stocks and ETFs, in it. */
@Component({
  selector: 'app-fund-share-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card sector-card" [attr.aria-label]="heading()">
      <h4>{{ heading() }}</h4>
      <p class="note">{{ hint() }}</p>
      <ng-content />
      @for (slice of shown(); track slice.name) {
        <details>
          <summary>
            <span class="sector-name"
              >{{ slice.name }}<small>{{ namesOf(slice) }}</small></span
            >
            <span class="bar" aria-hidden="true"><span [style.width.%]="widthOf(slice)"></span></span>
            <span class="amount">{{ money(slice.amount) }}</span>
            <strong class="share">{{ share(slice.share) }}</strong>
            <span class="chevron" aria-hidden="true">›</span>
          </summary>
          <ul>
            @for (fund of slice.funds; track fund.key) {
              <li>
                <strong>{{ fund.name }}</strong>
                <span class="amount">{{ money(fund.amount) }}</span><span class="share">{{
                  fund.share === null ? missing : share(fund.share)
                }}</span>
              </li>
            }
          </ul>
        </details>
      } @empty {
        <p class="note">{{ emptyText() }}</p>
      }
      @if (slices().length > limit) {
        <button type="button" class="secondary-button more" [attr.aria-expanded]="showAll()" (click)="showAll.set(!showAll())">
          {{ showAll() ? 'Show fewer' : 'Show all ' + slices().length }}
        </button>
      }
    </section>
  `,
  styleUrls: ['../../dashboard/sector-allocation-card.component.scss', './fund-card.scss'],
})
export class FundShareCardComponent {
  readonly heading = input.required<string>();
  readonly hint = input.required<string>();
  /** Largest first. */
  readonly slices = input.required<readonly FundSlice[]>();

  readonly currency = input<Currency>('INR');
  readonly emptyText = input('');

  readonly missing = MISSING;
  readonly limit = SLICES_SHOWN;
  readonly showAll = signal(false);
  readonly shown = computed(() => (this.showAll() ? this.slices() : this.slices().slice(0, SLICES_SHOWN)));
  readonly share = formatShare;
  private readonly mask = injectAmountMask();

  money(value: number | null): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  widthOf(slice: FundSlice): number {
    const largest = this.slices()[0].amount;
    return largest ? (slice.amount / largest) * 100 : 0;
  }

  namesOf(slice: FundSlice): string {
    return slice.funds.map((fund) => fund.name).join(', ');
  }
}
