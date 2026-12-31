import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney, formatShare } from '../../dashboard/dashboard-format';
import { FundBasis, FundPosition } from './fund-calculations';
import { FUND_SIZE_NAMES, fundSizes } from './fund-sizes';

/** Large, mid and small cap of all funds together and of each fund, as one bar and its figures. */
@Component({
  selector: 'app-fund-size-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" aria-label="By company size">
      <h4>By company size</h4>
      <p class="note">How much of each fund is in large, mid and small companies, by the companies it holds.</p>
      @for (row of rows(); track row.key) {
        <div class="fund" [class.all]="row.key === 'all'">
          <p class="line">
            <strong>{{ row.name }}</strong><span>{{ money(row.amount) }}</span>
          </p>
          @if (row.shares.length) {
            <div class="split" aria-hidden="true">
              @for (share of row.shares; track share.size) {
                <span [class]="'size-' + share.size.toLowerCase()" [style.flex-grow]="share.percent"></span>
              }
            </div>
            <ul>
              @for (share of row.shares; track share.size) {
                <li>
                  <i [class]="'size-' + share.size.toLowerCase()" aria-hidden="true"></i>{{ names[share.size] }}
                  <strong>{{ percent(share.percent) }}</strong>
                </li>
              }
            </ul>
          } @else {
            <p class="note">This fund's holdings are not known yet.</p>
          }
        </div>
      }
      <p class="note">
        By each company's value on NSE today. Large: from about ₹1.06 lakh crore. Mid: from about ₹33,600 crore. Small: below (AMFI, June
        2026).
      </p>
    </section>
  `,
  styleUrls: ['./fund-card.scss', './fund-size-card.component.scss'],
})
export class FundSizeCardComponent {
  readonly positions = input.required<readonly FundPosition[]>();
  readonly basis = input.required<FundBasis>();

  protected readonly names = FUND_SIZE_NAMES;
  protected readonly percent = formatShare;
  protected readonly rows = computed(() => {
    const { all, funds } = fundSizes(this.positions(), this.basis());
    // With one fund, both would say the same.
    return all && funds.length > 1 ? [all, ...funds] : funds;
  });
  private readonly mask = injectAmountMask();

  protected money(value: number | null): string {
    return this.mask(formatMoney(value, 'INR'));
  }
}
