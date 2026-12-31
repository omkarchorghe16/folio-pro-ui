import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';
import { MfInstalment, MfInstalmentQuery, MfPlanType, MfPurchase } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundPurchasesService } from '../../core/mutual-funds/mutual-fund-purchases.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { formatDate } from '../../core/preferences/display-format';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { formatMoney, formatExactQuantity } from '../dashboard/dashboard-format';
import { entryLabel, instalmentQuery, isRunningSip, localDay, toEntry } from './mf-entry';
import { FormResult, PurchaseForm, keepPast, positiveAmount, readForm, toForm, toText } from './mf-purchase-form';
import { rupees } from './mf-view';

const MAX_NAME_LENGTH = 255;
const TYPING_PAUSE_MS = 400;

/** Past NAVs for the entry being typed, or for the saved one. */
interface Lookup {
  state: 'none' | 'loading' | 'ready' | 'failed';
  instalments: MfInstalment[] | null;
}
const NOTHING: Lookup = { state: 'none', instalments: null };

/**
 * Records a SIP or a lump sum in a mutual fund. Opened for a fund that was saved before, it shows what was saved, to change it
 * or to add another entry. The Mutual Funds page and the Portfolio page open it.
 */
@Component({
  selector: 'app-mf-purchase-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-purchase-dialog.component.html',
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
export class MfPurchaseDialogComponent implements OnInit {
  readonly schemeCode = input.required<string>();
  readonly fundName = input.required<string>();
  /** The entry to change. Without one, the entries saved for the fund are looked up. */
  readonly purchase = input<MfPurchase | null>(null);
  /** Add an entry without looking up the saved ones. */
  readonly isNew = input(false);
  /** The plan a new entry starts with. */
  readonly initialPlan = input<MfPlanType>('DIRECT');
  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly today = localDay();
  readonly loadingEntries = signal(false);
  readonly entriesError = signal('');
  readonly entries = signal<readonly MfPurchase[]>([]);
  /** The saved entry in the form; null for a new one. */
  readonly edited = signal<MfPurchase | null>(null);
  readonly form = signal<PurchaseForm>(toForm(null, 'DIRECT', this.today));
  readonly isFromNext = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  /** The average price as it follows from amount and units; anything else in the field was typed. */
  private readonly workedOutPrice = signal('');
  private readonly typed = signal<Lookup>(NOTHING);
  private readonly past = signal<Lookup>(NOTHING);

  readonly isSip = computed(() => this.form().investmentType === 'SIP');
  readonly heading = computed(() => (this.edited() ? 'Change your investment' : 'Add to portfolio'));
  /** The monthly amount of a saved SIP was changed and its totals were not. */
  readonly hasNewSipAmount = computed(() => {
    const saved = this.edited();
    const { sipAmount, amount, units, price } = this.form();
    return (
      this.isSip() &&
      saved?.investmentType === 'SIP' &&
      !!saved.sipAmount &&
      !!sipAmount.trim() &&
      sipAmount.trim() !== toText(saved.sipAmount) &&
      amount === toText(saved.amount) &&
      units === toText(saved.units) &&
      price === this.workedOutPrice()
    );
  });
  private readonly result = computed<FormResult>(() => {
    const form = this.form();
    const nav = this.typed().instalments?.[0]?.nav ?? null;
    return readForm(form, form.price === this.workedOutPrice() ? '' : form.price, this.today, nav);
  });
  /** What the form comes to, in words. */
  readonly preview = computed(() => this.describe());
  /** The day's NAV is asked for also when only the units of a lump sum are typed. */
  private readonly query = computed<MfInstalmentQuery | null>(() => {
    const { planType, purchaseDate: startDate } = this.form();
    if (this.loadingEntries()) {
      return null;
    }
    if (this.isSip()) {
      const { request } = this.result();
      return request && instalmentQuery({ ...request, schemeCode: this.schemeCode() });
    }
    return startDate && startDate <= this.today
      ? { schemeCode: this.schemeCode(), planType, amount: positiveAmount(this.form().amount) ?? 1, startDate, endDate: startDate }
      : null;
  });

  private readonly purchasesService = inject(MutualFundPurchasesService);
  private readonly fundService = inject(MutualFundService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    toObservable(this.query)
      .pipe(
        distinctUntilChanged((one, two) => JSON.stringify(one) === JSON.stringify(two)),
        // The NAV of the day before the change must not be used for the new one.
        tap((query) => this.typed.set(query ? { state: 'loading', instalments: null } : NOTHING)),
        debounceTime(TYPING_PAUSE_MS),
        switchMap((query) => this.lookUp(query)),
        takeUntilDestroyed(),
      )
      .subscribe((lookup) => this.typed.set(lookup));
    toObservable(this.edited)
      .pipe(
        switchMap((saved) => this.lookUp(saved && saved.investmentType === 'SIP' ? instalmentQuery(saved) : null)),
        takeUntilDestroyed(),
      )
      .subscribe((lookup) => this.past.set(lookup));
  }

  ngOnInit(): void {
    this.open(this.purchase());
    if (this.purchase() || this.isNew()) {
      return;
    }
    this.loadingEntries.set(true);
    this.purchasesService
      .listPurchases()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (all) => {
          const own = all.filter(({ schemeCode }) => schemeCode === this.schemeCode());
          this.entries.set(own);
          this.open(own.find((entry) => isRunningSip(entry, this.today)) ?? own.at(0) ?? null);
          this.loadingEntries.set(false);
        },
        error: () => {
          this.entriesError.set('What you saved before could not be loaded. Saving now adds a new entry.');
          this.loadingEntries.set(false);
        },
      });
  }

  choose(event: Event): void {
    const id = Number(valueOf(event));
    this.open(this.entries().find((entry) => entry.id === id) ?? null);
  }

  set(field: Exclude<keyof PurchaseForm, 'isRunning'>, event: Event): void {
    this.form.update((form) => {
      const next: PurchaseForm = { ...form, [field]: valueOf(event) };
      const isTotal = field === 'amount' || field === 'units' || field === 'price';
      if (isTotal && form.totalsDate === this.edited()?.totalsDate) {
        // Totals from a new statement count up to now, not up to the day of the old ones.
        next.totalsDate = this.today;
      }
      if ((field === 'amount' || field === 'units') && form.price === this.workedOutPrice()) {
        const [amount, units] = [Number(next.amount.replace(/,/g, '')), Number(next.units.replace(/,/g, ''))];
        next.price = amount > 0 && units > 0 ? toText(amount / units) : '';
        this.workedOutPrice.set(next.price);
      }
      return next;
    });
  }

  setRunning(event: Event): void {
    const isRunning = valueOf(event) === 'yes';
    this.form.update((form) => ({ ...form, isRunning }));
  }

  setFromNext(event: Event): void {
    this.isFromNext.set(valueOf(event) === 'next');
  }

  labelOf(entry: MfPurchase): string {
    return entryLabel(entry, this.today, (amount) => formatMoney(amount, 'INR'));
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const { request: typed, problem } = this.result();
    this.error.set(problem);
    if (!typed) {
      return;
    }
    const saved = this.edited();
    let request = typed;
    if (saved && this.hasNewSipAmount() && this.isFromNext()) {
      const { state, instalments } = this.past();
      if (state === 'loading' || state === 'failed') {
        this.error.set('What the SIP came to so far is not known yet. Enter your totals, or try again in a moment.');
        return;
      }
      request = keepPast(typed, toEntry(saved, instalments, this.today));
    }
    this.saving.set(true);
    const call: Observable<MfPurchase> = saved
      ? this.purchasesService.updatePurchase(saved.id, request)
      : this.purchasesService.createPurchase({
          schemeCode: this.schemeCode(),
          fundName: this.fundName().slice(0, MAX_NAME_LENGTH),
          ...request,
        });
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.saved.emit(),
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(failure, 'Your investment could not be saved.'));
      },
    });
  }

  private open(entry: MfPurchase | null): void {
    const form = toForm(entry, this.initialPlan(), this.today);
    this.edited.set(entry);
    this.form.set(form);
    this.workedOutPrice.set(form.price);
    this.isFromNext.set(true);
    this.error.set('');
  }

  private lookUp(query: MfInstalmentQuery | null): Observable<Lookup> {
    return query
      ? this.fundService.getInstalments(query).pipe(
          map((instalments): Lookup => ({ state: 'ready', instalments })),
          catchError(() => of<Lookup>({ state: 'failed', instalments: null })),
          startWith<Lookup>({ state: 'loading', instalments: null }),
        )
      : of(NOTHING);
  }

  private describe(): string {
    const { request } = this.result();
    const { state, instalments } = this.typed();
    if (state === 'loading') {
      return 'Reading past NAVs…';
    }
    if (state === 'failed') {
      return 'Past NAVs of this plan are not available now. You can save; enter the units if you know them.';
    }
    const day = instalments?.at(0);
    const dayText = !this.isSip() && day ? `NAV on ${formatDate(day.navDate)}: ${rupees(day.nav)}. ` : '';
    if (!request) {
      return dayText;
    }
    if (this.hasNewSipAmount() && this.isFromNext()) {
      return 'What you have so far stays as it is; the new amount is added every month from now on.';
    }
    const draft: MfPurchase = { ...request, id: 0, userId: 0, schemeCode: this.schemeCode(), fundName: '' };
    const { invested, units } = toEntry(draft, instalments, this.today);
    if (state === 'ready' && !instalments?.length && units === null) {
      return this.isSip() ? 'No instalment has a NAV yet.' : 'No NAV is known for that day.';
    }
    return units === null
      ? dayText
      : `${dayText}${this.isSip() ? 'So far' : 'This comes to'}: ${formatMoney(invested, 'INR')} invested, ${formatExactQuantity(Number(units.toFixed(3)))} units, average price ${rupees(invested / units)}.`;
  }
}

function valueOf(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value;
}
