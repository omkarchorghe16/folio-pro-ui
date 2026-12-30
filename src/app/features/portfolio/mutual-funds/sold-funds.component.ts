import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { MISSING, formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { FundPortfolioStore } from './fund-portfolio-store';

/** Every mutual fund sale with what the sold units had cost and earned. */
@Component({
  selector: 'app-sold-funds',
  standalone: true,
  imports: [AppDatePipe, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sold-funds.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', './funds-panel.component.scss'],
})
export class SoldFundsComponent {
  readonly changed = output<MfSale>();
  readonly store = inject(FundPortfolioStore);
  readonly saleToUndo = signal<MfSale | null>(null);
  readonly totals = computed(() => this.store.soldTotals());
  readonly missing = MISSING;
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

  undo(sale: MfSale): void {
    this.saleToUndo.set(null);
    this.store.undoSale(sale);
  }
}
