import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MfPurchase } from '../../../core/mutual-funds/mutual-fund.models';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { toggled } from '../../../shared/utils/sets';
import { MISSING, formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { MfPurchaseDialogComponent } from '../../mutual-funds/mf-purchase-dialog.component';
import { rupees } from '../../mutual-funds/mf-view';
import { FundBasis, FundPosition, sliceByCategory, sliceBySector, sliceBySize } from './fund-calculations';
import { FundPortfolioStore } from './fund-portfolio-store';
import { FundShareCardComponent } from './fund-share-card.component';

/** The Mutual funds tab: every fund bought with its purchases, value and profit, and where the money is. */
@Component({
  selector: 'app-funds-panel',
  standalone: true,
  imports: [AppDatePipe, ConfirmDialogComponent, FundShareCardComponent, MfPurchaseDialogComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './funds-panel.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', './funds-panel.component.scss'],
})
export class FundsPanelComponent {
  readonly store = inject(FundPortfolioStore);
  readonly missing = MISSING;
  readonly rupees = rupees;
  readonly percent = formatSignedPercent;
  readonly gain = gainClass;

  /** Funds whose purchases are listed. */
  readonly openKeys = signal<ReadonlySet<string>>(new Set());
  /** The purchase being entered (null purchase) or changed; null while the popup is closed. */
  readonly target = signal<{ position: FundPosition; purchase: MfPurchase | null } | null>(null);
  readonly purchaseToRemove = signal<MfPurchase | null>(null);
  readonly basis = signal<FundBasis>('invested');
  readonly byCategory = computed(() => sliceByCategory(this.store.positions(), this.basis()));
  readonly bySize = computed(() => sliceBySize(this.store.positions(), this.basis()));
  readonly bySector = computed(() => sliceBySector(this.store.positions(), this.basis()));
  readonly notValued = computed(() => this.store.totals().invested - this.store.totals().valuedInvested);

  private readonly mask = injectAmountMask();

  money(value: number | null): string {
    return this.mask(formatMoney(value, 'INR'));
  }

  signedMoney(value: number | null): string {
    return this.mask(formatSignedMoney(value, 'INR'));
  }

  quantity(value: number | null | undefined): string {
    return this.mask(formatQuantity(value));
  }

  toggle(key: string): void {
    this.openKeys.update((keys) => toggled(keys, key));
  }

  onSaved(): void {
    this.target.set(null);
    this.store.load();
  }

  confirmRemove(purchase: MfPurchase): void {
    this.purchaseToRemove.set(null);
    this.store.remove(purchase);
  }
}
