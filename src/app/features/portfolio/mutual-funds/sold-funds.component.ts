import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { formatDate } from '../../../core/preferences/display-format';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { BadgeComponent, BadgeTone } from '../../../shared/ui/badge.component';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { FundPortfolioStore } from './fund-portfolio-store';
import { NOTABLE_CHANGE, SaleVerdict, reviewSale } from './fund-sale-review';
import { SoldFund } from './fund-sales';
import { heldText, soldReturnText } from './fund-yearly-text';

const VERDICTS: Readonly<Record<SaleVerdict, { text: string; tone: BadgeTone }>> = {
  good: { text: 'Good sale', tone: 'positive' },
  early: { text: 'Sold too early', tone: 'warning' },
  same: { text: 'About the same', tone: 'neutral' },
  new: { text: 'Too soon to say', tone: 'neutral' },
  unknown: { text: 'Not known', tone: 'neutral' },
};

/** Every mutual fund sale: what it earned, and whether selling was good by what the same units would be worth now. */
@Component({
  selector: 'app-sold-funds',
  standalone: true,
  imports: [AppDatePipe, BadgeComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sold-funds.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', './funds-panel.component.scss'],
})
export class SoldFundsComponent {
  readonly changed = output<MfSale>();
  readonly store = inject(FundPortfolioStore);
  readonly saleToRemove = signal<MfSale | null>(null);
  readonly rows = computed(() =>
    this.store.sold().map((sold) => ({ ...sold, review: reviewSale(sold.sale, this.store.funds().get(sold.sale.schemeCode)) })),
  );
  /** ", on 24 Dec 2026"; empty while no sale has a newer NAV. */
  readonly navDay = computed(() => {
    const { navDate } = this.store.salesReview();
    return navDate ? `, on ${formatDate(navDate)}` : '';
  });
  readonly totals = computed(() => this.store.soldTotals());
  readonly notable = NOTABLE_CHANGE;
  readonly heldText = heldText;
  readonly returnText = soldReturnText;
  readonly percent = formatSignedPercent;
  readonly gain = gainClass;
  private readonly mask = injectAmountMask();

  money(value: number | null): string {
    return this.mask(formatMoney(value, 'INR'));
  }

  signedMoney(value: number | null): string {
    return this.mask(formatSignedMoney(value, 'INR'));
  }

  quantity(value: number): string {
    return this.mask(formatQuantity(value));
  }

  verdictText(verdict: SaleVerdict): string {
    return verdict === 'unknown' && this.store.loadingFunds() ? 'Loading…' : VERDICTS[verdict].text;
  }

  toneOf(verdict: SaleVerdict): BadgeTone {
    return VERDICTS[verdict].tone;
  }

  /** The days the sold units were bought, shown on hover. */
  boughtText({ boughtFrom, boughtUntil }: SoldFund): string {
    if (!boughtFrom) {
      return '';
    }
    return `Bought ${formatDate(boughtFrom)}${boughtUntil === boughtFrom ? '' : ` to ${formatDate(boughtUntil)}`}`;
  }

  remove(sale: MfSale): void {
    this.saleToRemove.set(null);
    this.store.removeSale(sale);
  }
}
