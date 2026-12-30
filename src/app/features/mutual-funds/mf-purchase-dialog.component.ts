import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/http/api-error';
import { MfFundDetail, MfPlanType, MfPurchase, MfPurchaseChangeRequest } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundPurchasesService } from '../../core/mutual-funds/mutual-fund-purchases.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { parseDecimal } from '../dashboard/dashboard-format';
import { planNav, rupees } from './mf-view';

const MAX_INTEGER_DIGITS = 12;
const MAX_AMOUNT_DECIMALS = 2;
const MAX_UNIT_DECIMALS = 4;
const MAX_NAME_LENGTH = 255;

/** Records a purchase of a mutual fund, or changes one. The Mutual Funds page and the Portfolio page open it. */
@Component({
  selector: 'app-mf-purchase-dialog',
  standalone: true,
  imports: [AppDatePipe, DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-purchase-dialog.component.html',
})
export class MfPurchaseDialogComponent implements OnInit {
  readonly schemeCode = input.required<string>();
  readonly fundName = input.required<string>();
  /** The purchase to change; null to add one. */
  readonly purchase = input<MfPurchase | null>(null);
  /** The plan a new purchase starts with. */
  readonly initialPlan = input<MfPlanType>('DIRECT');
  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly today = localDay(new Date());
  readonly planType = signal<MfPlanType>('DIRECT');
  readonly purchaseDate = signal(this.today);
  readonly amount = signal('');
  readonly units = signal('');
  readonly error = signal('');
  readonly saving = signal(false);
  private readonly fund = signal<MfFundDetail | null>(null);
  private readonly fundFailed = signal(false);

  readonly heading = computed(() => (this.purchase() ? 'Change purchase' : 'Add to portfolio'));
  readonly amountValue = computed(() => positive(parseDecimal(this.amount(), MAX_INTEGER_DIGITS, MAX_AMOUNT_DECIMALS)));
  readonly nav = computed(() => planNav(this.fund(), this.planType()));
  readonly navNote = computed(() => {
    if (this.fundFailed()) {
      return 'The latest NAV could not be loaded. You can still save the purchase.';
    }
    return this.fund() ? `The NAV of the ${this.planType() === 'DIRECT' ? 'Direct' : 'Regular'} plan is not in the catalog.` : '';
  });
  readonly rupees = rupees;

  private readonly purchasesService = inject(MutualFundPurchasesService);
  private readonly fundService = inject(MutualFundService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const purchase = this.purchase();
    this.planType.set(purchase?.planType ?? this.initialPlan());
    if (purchase) {
      this.purchaseDate.set(purchase.purchaseDate);
      this.amount.set(plainNumber(purchase.amount));
      this.units.set(purchase.units ? plainNumber(purchase.units) : '');
    }
    this.fundService
      .getFund(this.schemeCode())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (fund) => this.fund.set(fund), error: () => this.fundFailed.set(true) });
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  setPlan(event: Event): void {
    this.planType.set((event.target as HTMLSelectElement).value as MfPlanType);
  }

  fillUnits(): void {
    const amount = this.amountValue();
    const latest = this.nav();
    if (amount !== null && latest) {
      this.units.set(plainNumber(amount / latest.nav));
    }
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const request = this.readForm();
    if (!request) {
      return;
    }
    this.saving.set(true);
    const purchase = this.purchase();
    const call = purchase
      ? this.purchasesService.updatePurchase(purchase.id, request)
      : this.purchasesService.createPurchase({
          schemeCode: this.schemeCode(),
          fundName: this.fundName().slice(0, MAX_NAME_LENGTH),
          ...request,
        });
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.saved.emit(),
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(failure, 'The purchase could not be saved.'));
      },
    });
  }

  /** Null, with the reason shown, when something typed cannot be saved. */
  private readForm(): MfPurchaseChangeRequest | null {
    const amount = this.amountValue();
    const units = positive(parseDecimal(this.units(), MAX_INTEGER_DIGITS, MAX_UNIT_DECIMALS));
    const purchaseDate = this.purchaseDate();
    const problem =
      !purchaseDate || purchaseDate > this.today
        ? 'Enter the date of purchase, today or earlier.'
        : amount === null
          ? 'Enter the amount you invested, with at most 2 decimals.'
          : this.units().trim() && units === null
            ? 'Units must be a number above 0 with at most 4 decimals, or empty.'
            : '';
    this.error.set(problem);
    return problem || amount === null ? null : { planType: this.planType(), purchaseDate, amount, units };
  }
}

function positive(value: number | null): number | null {
  return value !== null && value > 0 ? value : null;
}

/** Without grouping or exponent, so that it can be read again. */
function plainNumber(value: number): string {
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: MAX_UNIT_DECIMALS });
}

/** yyyy-MM-dd in the browser's time zone. */
function localDay(moment: Date): string {
  const pad = (part: number): string => String(part).padStart(2, '0');
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}
