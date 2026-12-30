import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MfPurchase } from '../../../core/mutual-funds/mutual-fund.models';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { toggled } from '../../../shared/utils/sets';
import { MISSING, formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { MfPurchaseDialogComponent } from '../../mutual-funds/mf-purchase-dialog.component';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { MfEntry, entryLabel, localDay } from '../../mutual-funds/mf-entry';
import { rupees } from '../../mutual-funds/mf-view';
import { FundBasis, FundPosition, sliceByCategory, sliceBySector, sliceBySize } from './fund-calculations';
import { fundPairs, fundsWithoutShares, repeatedCompanies } from './fund-overlap';
import { FundPairsCardComponent } from './fund-pairs-card.component';
import { FundPortfolioStore } from './fund-portfolio-store';
import { FundShareCardComponent } from './fund-share-card.component';

/** The Mutual funds tab: every fund bought with its SIPs and lump sums, value and profit, and where the money is. */
@Component({
  selector: 'app-funds-panel',
  standalone: true,
  imports: [AppDatePipe, ConfirmDialogComponent, FundPairsCardComponent, FundShareCardComponent, MfPurchaseDialogComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './funds-panel.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', './funds-panel.component.scss'],
})
export class FundsPanelComponent {
  readonly store = inject(FundPortfolioStore);
  /** The India stocks & ETFs table of the same page. */
  private readonly holdings = inject(HoldingFactsStore);
  private readonly stocks = computed(() => this.holdings.states().India);
  readonly missing = MISSING;
  readonly rupees = rupees;
  readonly percent = formatSignedPercent;
  readonly gain = gainClass;

  /** Funds whose purchases are listed. */
  readonly openKeys = signal<ReadonlySet<string>>(new Set());
  /** The purchase being entered (null purchase) or changed; null while the popup is closed. */
  readonly target = signal<{ position: FundPosition; purchase: MfPurchase | null } | null>(null);
  readonly entryToRemove = signal<MfEntry | null>(null);
  readonly basis = signal<FundBasis>('invested');
  readonly byCategory = computed(() => sliceByCategory(this.store.positions(), this.basis()));
  readonly bySize = computed(() => sliceBySize(this.store.positions(), this.basis()));
  readonly bySector = computed(() => sliceBySector(this.store.positions(), this.basis()));
  readonly repeated = computed(() => repeatedCompanies(this.store.positions(), this.stocks()?.rows ?? [], this.basis()));
  readonly pairs = computed(() => fundPairs(this.store.positions()));
  readonly pairsEmptyText = computed(() =>
    new Set(this.store.positions().map(({ schemeCode }) => schemeCode)).size > 1
      ? 'Your funds have no company in common.'
      : 'Shown when you hold two or more funds.',
  );
  readonly withoutShares = computed(() => fundsWithoutShares(this.store.positions()));
  readonly stockNote = computed(() => {
    const stocks = this.stocks();
    if (stocks?.failed) {
      return 'Your India stocks could not be loaded, so they are not compared.';
    }
    return !stocks || stocks.loading ? 'Your India stocks are still loading.' : '';
  });
  readonly notValued = computed(() => this.store.totals().invested - this.store.totals().valuedInvested);

  private readonly today = localDay();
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

  labelOf({ purchase }: MfEntry): string {
    return entryLabel(purchase, this.today, (amount) => this.money(amount));
  }

  toggle(key: string): void {
    this.openKeys.update((keys) => toggled(keys, key));
  }

  onSaved(): void {
    this.target.set(null);
    this.store.load();
  }

  confirmRemove(purchase: MfPurchase): void {
    this.entryToRemove.set(null);
    this.store.remove(purchase);
  }
}
