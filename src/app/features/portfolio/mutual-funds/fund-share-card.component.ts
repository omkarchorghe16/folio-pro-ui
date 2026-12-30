import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { FundSlice } from './fund-calculations';

const SLICES_SHOWN = 8;

/** One way to split the mutual funds, as ranked bars. A line opens to the funds in it. */
@Component({
  selector: 'app-fund-share-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card sector-card" [attr.aria-label]="heading()">
      <h4>{{ heading() }}</h4>
      <p class="note">{{ hint() }}</p>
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
                <span>{{ fund.name }}</span>
                <span class="amount">{{ money(fund.amount) }}</span><span class="share">{{ share(fund.share) }}</span>
              </li>
            }
          </ul>
        </details>
      }
      @if (slices().length > limit) {
        <button type="button" class="secondary-button more" [attr.aria-expanded]="showAll()" (click)="showAll.set(!showAll())">
          {{ showAll() ? 'Show fewer' : 'Show all ' + slices().length }}
        </button>
      }
    </section>
  `,
  styleUrl: '../../dashboard/sector-allocation-card.component.scss',
  styles: `
    h4 {
      margin: 0;
    }
    h4 + .note {
      margin: var(--space-1) 0 var(--space-3);
    }
  `,
})
export class FundShareCardComponent {
  readonly heading = input.required<string>();
  readonly hint = input.required<string>();
  /** Largest first. */
  readonly slices = input.required<readonly FundSlice[]>();

  readonly limit = SLICES_SHOWN;
  readonly showAll = signal(false);
  readonly shown = computed(() => (this.showAll() ? this.slices() : this.slices().slice(0, SLICES_SHOWN)));
  readonly share = formatShare;
  private readonly mask = injectAmountMask();

  money(value: number): string {
    return this.mask(formatMoney(value, 'INR'));
  }

  widthOf(slice: FundSlice): number {
    const largest = this.slices()[0].amount;
    return largest ? (slice.amount / largest) * 100 : 0;
  }

  namesOf(slice: FundSlice): string {
    return slice.funds.map((fund) => fund.name).join(', ');
  }
}
