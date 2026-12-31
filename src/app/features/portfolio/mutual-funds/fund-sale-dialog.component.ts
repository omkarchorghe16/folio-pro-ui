import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/http/api-error';
import { MfPlanType, MfSale, MfSaleChangeRequest } from '../../../core/mutual-funds/mutual-fund.models';
import { MutualFundSalesService } from '../../../core/mutual-funds/mutual-fund-sales.service';
import { MutualFundService } from '../../../core/mutual-funds/mutual-fund.service';
import { formatDate } from '../../../core/preferences/display-format';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../../shared/ui/error-banner.component';
import { formatExactQuantity, formatMoney, formatQuantity, formatSignedPercent } from '../../dashboard/dashboard-format';
import { MfEntry, isRunningSip, localDay } from '../../mutual-funds/mf-entry';
import { positiveAmount, positiveUnits, toText } from '../../mutual-funds/mf-purchase-form';
import { rupees } from '../../mutual-funds/mf-view';
import { planKey, profitOf } from './fund-calculations';
import { FundPortfolioStore } from './fund-portfolio-store';
import { NO_UNITS, applySales, availableUnits } from './fund-sales';

const TYPING_PAUSE_MS = 400;
const DRAFT_ID = Number.MAX_SAFE_INTEGER;

/** What the person types: the units, or the money received. */
type SaleMode = 'units' | 'amount' | 'all';
const MODES: readonly { mode: SaleMode; name: string }[] = [
  { mode: 'units', name: 'Units' },
  { mode: 'amount', name: 'Amount (₹)' },
  { mode: 'all', name: 'Everything' },
];

/** The plan of a fund that is sold; nav is its latest one, when known. */
export interface SoldPlan {
  schemeCode: string;
  planType: MfPlanType;
  name: string;
  nav: number | null;
  navDate: string | null;
}

interface DayNav {
  isLoading: boolean;
  nav: number | null;
  navDate: string | null;
}
const NO_NAV: DayNav = { isLoading: false, nav: null, navDate: null };

/** Records that all or some units of a fund were sold, or changes such a sale. The purchases stay as they are. */
@Component({
  selector: 'app-fund-sale-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fund-sale-dialog.component.html',
  // A long option must not make the fields wider than the popup on a phone.
  styles: `
    form {
      grid-template-columns: minmax(0, 1fr);
    }
    .how-much {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: end;
      gap: var(--space-3);
    }
    label,
    select,
    input {
      min-width: 0;
      max-width: 100%;
    }
  `,
})
export class FundSaleDialogComponent implements OnInit {
  readonly plan = input.required<SoldPlan>();
  /** The sale to change; null for a new one. */
  readonly sale = input<MfSale | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly today = localDay();
  readonly saleDate = signal(this.today);
  readonly modes = MODES;
  readonly mode = signal<SaleMode>('units');
  /** Null while the units follow from the amount and the NAV. */
  private readonly typedUnits = signal<string | null>('');
  /** Null while the amount follows from the units and the NAV. */
  private readonly typedAmount = signal<string | null>(null);
  readonly error = signal('');
  readonly saving = signal(false);
  private readonly dayNav = signal<DayNav>(NO_NAV);

  private readonly store = inject(FundPortfolioStore);
  private readonly salesService = inject(MutualFundSalesService);
  private readonly fundService = inject(MutualFundService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly otherSales = computed(() => this.store.sales().filter(({ id }) => id !== this.sale()?.id));
  readonly available = computed(() => availableUnits(this.store.entries(), this.otherSales(), planKey(this.plan()), this.saleDate()));
  readonly availableText = computed(() => formatExactQuantity(Number(this.available().toFixed(4))));
  private readonly unitsText = computed(() => {
    if (this.mode() === 'all') {
      return toText(Number(this.available().toFixed(4)));
    }
    const amount = positiveAmount(this.typedAmount() ?? '');
    const { nav } = this.dayNav();
    return this.typedUnits() ?? (amount && nav ? toText(Number((amount / nav).toFixed(4))) : '');
  });
  private readonly amountText = computed(() => {
    const units = positiveUnits(this.unitsText());
    const { nav } = this.dayNav();
    return this.typedAmount() ?? (units && nav ? toText(Number((units * nav).toFixed(2))) : '');
  });
  /** The box beside the drop-down, and the other figure under it. */
  readonly mainText = computed(() => (this.mode() === 'amount' ? this.amountText() : this.unitsText()));
  readonly otherText = computed(() => (this.mode() === 'amount' ? this.unitsText() : this.amountText()));
  readonly hasRunningSip = computed(() =>
    this.store.entries().some(({ purchase }) => planKey(purchase) === planKey(this.plan()) && isRunningSip(purchase, this.today)),
  );
  private readonly result = computed(() => this.read());
  /** The NAV of the day with what the sale comes to, and what is left of the fund after it. */
  readonly preview = computed(() => this.describe());

  constructor() {
    toObservable(this.saleDate)
      .pipe(
        distinctUntilChanged(),
        switchMap((date) =>
          of(date).pipe(
            debounceTime(TYPING_PAUSE_MS),
            switchMap(() => this.readNav(date)),
            startWith({ ...NO_NAV, isLoading: true }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((dayNav) => this.dayNav.set(dayNav));
  }

  ngOnInit(): void {
    const sale = this.sale();
    if (sale) {
      this.saleDate.set(sale.saleDate);
      this.typedUnits.set(toText(sale.units));
      this.typedAmount.set(toText(sale.amount));
    }
  }

  setDate(event: Event): void {
    this.saleDate.set(valueOf(event));
    this.refill();
  }

  /** Both figures stay as they are, but from now on the other one of the two is worked out. */
  setMode(event: Event): void {
    const mode = valueOf(event) as SaleMode;
    const [units, amount] = [this.unitsText(), this.amountText()];
    if (mode === 'amount') {
      this.typedUnits.set(this.typedAmount()?.trim() ? units : null);
      this.typedAmount.set(amount);
    } else {
      if (this.typedUnits() === null) {
        this.typedAmount.set(null);
      }
      this.typedUnits.set(units);
    }
    this.mode.set(mode);
    this.refill();
  }

  setMain(event: Event): void {
    if (this.mode() === 'amount') {
      this.typedAmount.set(valueOf(event));
      this.typedUnits.set(null);
      this.error.set('');
      return;
    }
    // Typing over "Everything" means some units.
    this.mode.set('units');
    this.typedUnits.set(valueOf(event));
    this.refill();
  }

  setOther(event: Event): void {
    (this.mode() === 'amount' ? this.typedUnits : this.typedAmount).set(valueOf(event));
    this.error.set('');
  }

  /** An emptied figure stays empty while the person types another one, and is worked out again for other units or another day. */
  private refill(): void {
    this.error.set('');
    (this.mode() === 'amount' ? this.typedUnits : this.typedAmount).update((typed) => typed?.trim() || null);
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const { request, problem } = this.result();
    this.error.set(problem);
    if (!request) {
      return;
    }
    this.saving.set(true);
    const sale = this.sale();
    const { schemeCode, planType, name } = this.plan();
    const call: Observable<MfSale> = sale
      ? this.salesService.updateSale(sale.id, request)
      : this.salesService.createSale({ schemeCode, planType, fundName: name.slice(0, 255), ...request });
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.saved.emit(),
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(failure, 'Your sale could not be saved.'));
      },
    });
  }

  private read(): { request: MfSaleChangeRequest | null; problem: string } {
    const saleDate = this.saleDate();
    const available = this.available();
    const units = positiveUnits(this.unitsText());
    const amount = positiveAmount(this.amountText());
    const refuse = (problem: string) => ({ request: null, problem });
    if (!saleDate || saleDate > this.today) {
      return refuse('Enter the date of the sale, today or earlier.');
    }
    if (!available) {
      return refuse(
        'No units are known that you could have sold on that day. Check the date, or choose Edit on the fund to complete its purchase.',
      );
    }
    if (amount === null && this.mode() === 'amount') {
      return refuse('Enter the amount you received, above 0 with at most 2 decimals.');
    }
    if (units === null) {
      return refuse('Units must be a number above 0 with at most 4 decimals.');
    }
    if (units > available + NO_UNITS) {
      return refuse(`You could sell at most ${this.availableText()} units on that day.`);
    }
    if (amount === null) {
      return refuse('Enter the amount you received, above 0 with at most 2 decimals.');
    }
    return { request: { saleDate, units, amount }, problem: '' };
  }

  private describe(): { sale: string; left: string } {
    const { isLoading, nav, navDate } = this.dayNav();
    if (isLoading) {
      return { sale: 'Reading the NAV of that day…', left: '' };
    }
    const navText =
      nav && navDate
        ? `NAV on ${formatDate(navDate)}: ${rupees(nav)}. `
        : 'No NAV is known for that day; enter both the units and the amount. ';
    const { request } = this.result();
    if (!request) {
      return { sale: navText, left: '' };
    }
    const { schemeCode, planType, name } = this.plan();
    const draft: MfSale = { ...request, id: this.sale()?.id ?? DRAFT_ID, userId: 0, schemeCode, planType, fundName: name };
    const { held, sold } = applySales(this.store.entries(), [...this.otherSales(), draft], this.today);
    const own = sold.find(({ sale }) => sale === draft);
    const left = this.describeLeft(held.filter(({ purchase }) => planKey(purchase) === planKey(this.plan())));
    if (own?.cost == null || own.profit === null) {
      return { sale: navText, left };
    }
    const sale = `${navText}These units cost ${formatMoney(own.cost, 'INR')}: a ${own.profit < 0 ? 'loss' : 'profit'} of ${formatMoney(Math.abs(own.profit), 'INR')} (${formatSignedPercent(own.profitPercent)}).`;
    return { sale, left };
  }

  /** What the fund's line in the table will show after the sale. */
  private describeLeft(held: readonly MfEntry[]): string {
    const units = held.reduce((total, entry) => total + (entry.units ?? 0), 0);
    if (units < NO_UNITS) {
      return 'After this sale you hold no units of this fund.';
    }
    const invested = held.reduce((total, entry) => total + entry.valuedInvested, 0);
    const { nav } = this.plan();
    const value = nav === null ? null : units * nav;
    const worth =
      value === null ? '' : `, now worth ${formatMoney(value, 'INR')} (${formatSignedPercent(profitOf(value, invested).profitPercent)})`;
    return `After this sale you hold ${formatQuantity(units)} units: ${formatMoney(invested, 'INR')} invested${worth}.`;
  }

  /** The NAV of the day, or the latest one when the day has none yet. */
  private readNav(date: string): Observable<DayNav> {
    const { schemeCode, planType, nav, navDate } = this.plan();
    const latest: DayNav = nav && navDate && date >= navDate ? { isLoading: false, nav, navDate } : NO_NAV;
    if (!date || date > this.today) {
      return of(NO_NAV);
    }
    return this.fundService.getInstalments({ schemeCode, planType, amount: 1, startDate: date, endDate: date }).pipe(
      map(([day]): DayNav => (day ? { isLoading: false, nav: day.nav, navDate: day.navDate } : latest)),
      catchError(() => of(latest)),
    );
  }
}

function valueOf(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value;
}
