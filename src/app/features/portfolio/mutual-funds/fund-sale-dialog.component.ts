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
import { formatMoney, formatQuantity, formatSignedPercent } from '../../dashboard/dashboard-format';
import { isRunningSip, localDay } from '../../mutual-funds/mf-entry';
import { positiveAmount, positiveUnits, toText } from '../../mutual-funds/mf-purchase-form';
import { rupees } from '../../mutual-funds/mf-view';
import { planKey } from './fund-calculations';
import { FundPortfolioStore } from './fund-portfolio-store';
import { NO_UNITS, applySales, availableUnits } from './fund-sales';

const TYPING_PAUSE_MS = 400;
const DRAFT_ID = Number.MAX_SAFE_INTEGER;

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
    label,
    select {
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
  readonly isAll = signal(true);
  private readonly typedUnits = signal('');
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
  readonly availableText = computed(() => formatQuantity(Number(this.available().toFixed(4))));
  readonly unitsText = computed(() => (this.isAll() ? toText(this.available()) : this.typedUnits()));
  readonly amountText = computed(() => {
    const units = positiveUnits(this.unitsText());
    const { nav } = this.dayNav();
    return this.typedAmount() ?? (units && nav ? toText(Number((units * nav).toFixed(2))) : '');
  });
  readonly hasRunningSip = computed(() =>
    this.store.entries().some(({ purchase }) => planKey(purchase) === planKey(this.plan()) && isRunningSip(purchase, this.today)),
  );
  private readonly result = computed(() => this.read());
  /** The NAV of the day, and what the sale comes to. */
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
      this.isAll.set(false);
      this.typedUnits.set(toText(sale.units));
      this.typedAmount.set(toText(sale.amount));
    }
  }

  setDate(event: Event): void {
    this.saleDate.set(valueOf(event));
    this.refillAmount();
  }

  setAll(event: Event): void {
    this.isAll.set(valueOf(event) === 'all');
    this.refillAmount();
  }

  setUnits(event: Event): void {
    this.typedUnits.set(valueOf(event));
    this.refillAmount();
  }

  setAmount(event: Event): void {
    this.typedAmount.set(valueOf(event));
    this.error.set('');
  }

  /** An emptied amount stays empty while the person types another one, and is worked out again for other units or another day. */
  private refillAmount(): void {
    this.error.set('');
    this.typedAmount.update((typed) => typed?.trim() || null);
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
      return refuse('No units are known that you could have sold on that day. Check the date, or add the units under Investments.');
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

  private describe(): string {
    const { isLoading, nav, navDate } = this.dayNav();
    if (isLoading) {
      return 'Reading the NAV of that day…';
    }
    const navText =
      nav && navDate ? `NAV on ${formatDate(navDate)}: ${rupees(nav)}. ` : 'No NAV is known for that day; enter what you received. ';
    const { request } = this.result();
    if (!request) {
      return navText;
    }
    const { schemeCode, planType, name } = this.plan();
    const draft: MfSale = { ...request, id: this.sale()?.id ?? DRAFT_ID, userId: 0, schemeCode, planType, fundName: name };
    const { sold } = applySales(this.store.entries(), [...this.otherSales(), draft], this.today);
    const own = sold.find(({ sale }) => sale === draft);
    return own?.cost == null || own.profit === null
      ? navText
      : `${navText}These units cost ${formatMoney(own.cost, 'INR')}: a ${own.profit < 0 ? 'loss' : 'profit'} of ${formatMoney(Math.abs(own.profit), 'INR')} (${formatSignedPercent(own.profitPercent)}).`;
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
