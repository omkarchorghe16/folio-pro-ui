import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MfPurchase, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { formatDate } from '../../../core/preferences/display-format';
import { FundLinkComponent } from '../../../shared/components/fund-link/fund-link.component';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { CollapseButtonComponent } from '../../../shared/ui/collapse-button.component';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { MfPurchaseDialogComponent } from '../../mutual-funds/mf-purchase-dialog.component';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { MfEntry, entryLabel, localDay } from '../../mutual-funds/mf-entry';
import { rupees } from '../../mutual-funds/mf-view';
import { FundPosition, FundTotals, planKey, sliceByCategory, sliceBySector } from './fund-calculations';
import { FundEntriesDialogComponent } from './fund-entries-dialog.component';
import { fundPairs, fundsWithoutShares, repeatedCompanies } from './fund-overlap';
import { FundPairsCardComponent } from './fund-pairs-card.component';
import { FundPatternsCardComponent } from './fund-patterns-card.component';
import { FundPortfolioStore } from './fund-portfolio-store';
import { FundSaleDialogComponent, SoldPlan } from './fund-sale-dialog.component';
import { FundShareCardComponent } from './fund-share-card.component';
import { FundSizeCardComponent } from './fund-size-card.component';
import { heldText, yearlyReturnText } from './fund-yearly-text';
import { SoldFundsComponent } from './sold-funds.component';

/** The Mutual funds tab: every fund bought with its SIPs and lump sums, value and profit, and where the money is. */
@Component({
  selector: 'app-funds-panel',
  standalone: true,
  imports: [
    FundLinkComponent,
    CollapseButtonComponent,
    ConfirmDialogComponent,
    FundEntriesDialogComponent,
    FundPairsCardComponent,
    FundSaleDialogComponent,
    FundShareCardComponent,
    FundSizeCardComponent,
    FundPatternsCardComponent,
    MfPurchaseDialogComponent,
    RouterLink,
    SoldFundsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './funds-panel.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', './funds-panel.component.scss'],
})
export class FundsPanelComponent {
  readonly store = inject(FundPortfolioStore);
  /** The India stocks & ETFs table of the same page. */
  private readonly holdings = inject(HoldingFactsStore);
  private readonly stocks = computed(() => this.holdings.states().India);
  readonly rupees = rupees;
  readonly percent = formatSignedPercent;
  readonly gain = gainClass;

  readonly yearlyText = (of: FundPosition | FundTotals): string => yearlyReturnText(of);
  readonly yearlyGain = (of: FundPosition | FundTotals): string =>
    gainClass(of.yearlyReturnState === 'SHORT' ? of.profitPercent : of.yearlyReturn);
  readonly heldText = heldText;

  /** The purchase being entered (null purchase) or changed; null while the popup is closed. */
  readonly target = signal<{ position: FundPosition; purchase: MfPurchase | null } | null>(null);
  /** The sale being entered (null sale) or changed; null while the popup is closed. */
  readonly saleTarget = signal<{ plan: SoldPlan; sale: MfSale | null } | null>(null);
  /** A fund bought more than once, while the person picks the investment to edit. */
  readonly choosing = signal<FundPosition | null>(null);
  readonly toRemove = signal<{ position: FundPosition; entries: readonly MfEntry[] } | null>(null);
  readonly byCategory = computed(() => sliceByCategory(this.store.held()));
  readonly bySector = computed(() => sliceBySector(this.store.held()));
  readonly repeated = computed(() => repeatedCompanies(this.store.held(), this.stocks()?.rows ?? []));
  readonly pairs = computed(() => fundPairs(this.store.held()));
  readonly pairsEmptyText = computed(() =>
    new Set(this.store.held().map(({ schemeCode }) => schemeCode)).size > 1
      ? 'Your funds have no company in common.'
      : 'Shown when you hold two or more funds.',
  );
  readonly withoutShares = computed(() => fundsWithoutShares(this.store.held()));
  /** Funds still held that have no value, so the split leaves them out. */
  readonly withoutValue = computed(() =>
    this.store
      .held()
      .filter(({ currentValue }) => currentValue === null)
      .map(({ name }) => name),
  );
  readonly stockNote = computed(() => {
    const stocks = this.stocks();
    if (stocks?.failed) {
      return 'Your India stocks could not be loaded, so they are not compared.';
    }
    return !stocks || stocks.loading ? 'Your India stocks are still loading.' : '';
  });
  readonly notValued = computed(() => this.store.totals().invested - this.store.totals().valuedInvested);

  /** ", of 24 Dec 2026", or the first and last day when the funds' NAVs are of different days. */
  readonly navDates = computed(() => {
    const days = this.store
      .positions()
      .flatMap(({ navDate }) => navDate ?? [])
      .sort();
    if (!days.length) {
      return '';
    }
    const [first, last] = [days[0], days[days.length - 1]];
    return first === last ? `, of ${formatDate(last)}` : `, of ${formatDate(first)} to ${formatDate(last)}`;
  });
  readonly hasEstimatedReturn = computed(() => this.store.positions().some(({ yearlyReturnState }) => yearlyReturnState === 'ESTIMATED'));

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

  dateHint({ yearlyReturnState, fund }: FundPosition): string {
    return yearlyReturnState === 'WRONG_DATE'
      ? `The purchase date is before this fund began (${formatDate(fund?.launchDate)}). Correct it to see the yearly return.`
      : 'Add the date of purchase to see the yearly return.';
  }

  edit(position: FundPosition): void {
    if (position.entries.length === 1) {
      this.editEntry(position, position.entries[0]);
    } else {
      this.choosing.set(position);
    }
  }

  editEntry(position: FundPosition, { purchase }: MfEntry): void {
    this.choosing.set(null);
    this.target.set({ position, purchase });
  }

  removeEntry(position: FundPosition, entry: MfEntry): void {
    this.choosing.set(null);
    this.toRemove.set({ position, entries: [entry] });
  }

  hasSold(entries: readonly MfEntry[]): boolean {
    return entries.some(({ soldUnits }) => soldUnits > 0);
  }

  changeSale(sale: MfSale): void {
    const held = this.store.positions().find(({ key }) => key === planKey(sale));
    this.saleTarget.set({ plan: { ...sale, name: sale.fundName, nav: held?.nav ?? null, navDate: held?.navDate ?? null }, sale });
  }

  onSaved(): void {
    this.target.set(null);
    this.saleTarget.set(null);
    this.store.load();
  }

  confirmRemove(entries: readonly MfEntry[]): void {
    this.toRemove.set(null);
    this.store.remove(entries.map(({ purchase }) => purchase));
  }
}
