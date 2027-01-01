import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, catchError, of, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../../../core/http/api-error';
import { HoldingPricesService } from '../../../core/portfolio/holding-prices.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { HoldingPrice } from '../../../core/portfolio/stock-holdings.models';
import { StockSale } from '../../../core/portfolio/stock-sales.models';
import { StockSalesService } from '../../../core/portfolio/stock-sales.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { StockLinkComponent } from '../../../shared/components/stock-link/stock-link.component';
import { BadgeComponent } from '../../../shared/ui/badge.component';
import { CollapseButtonComponent } from '../../../shared/ui/collapse-button.component';
import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog.component';
import { formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { HoldingsState } from '../../dashboard/sector-allocation-calculations';
import { localDay } from '../../mutual-funds/mf-entry';
import { NOTABLE_CHANGE, SaleVerdict, VERDICTS } from '../mutual-funds/fund-sale-review';
import { heldText, soldReturnText } from '../mutual-funds/fund-yearly-text';
import { SaleTarget, StockSaleDialogComponent } from './stock-sale-dialog.component';
import { toSoldStock, totalSold } from './stock-sale-calculations';

/** Every sale of one country's stocks and ETFs: what it earned, and whether selling was good by the latest price. */
@Component({
  selector: 'app-sold-stocks',
  standalone: true,
  imports: [AppDatePipe, BadgeComponent, CollapseButtonComponent, ConfirmDialogComponent, StockLinkComponent, StockSaleDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sold-stocks.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', '../mutual-funds/funds-panel.component.scss'],
})
export class SoldStocksComponent implements OnInit {
  readonly market = input.required<WatchlistMarket>();
  /** What is held now; a sale can only grow by shares that are still there. */
  readonly state = input<HoldingsState | null>(null);
  /** A sale was changed or removed, and the holding with it. */
  readonly changed = output<void>();

  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly headingId = computed(() => `sold-${this.market().toLowerCase()}`);
  protected readonly error = signal('');
  protected readonly loadingPrices = signal(false);
  protected readonly removingId = signal<number | null>(null);
  protected readonly toRemove = signal<StockSale | null>(null);
  protected readonly edited = signal<StockSale | null>(null);
  protected readonly isHoldingKnown = computed(() => !!this.state() && !this.state()!.loading && !this.state()!.failed);
  protected readonly editTarget = computed((): SaleTarget | null => {
    const sale = this.edited();
    const held = this.state()?.rows.find(({ holding }) => holding.symbol === sale?.symbol);
    return (
      sale && {
        holdingId: null,
        symbol: sale.symbol,
        name: sale.name,
        held: held?.holding.quantity ?? 0,
        averageCost: sale.averageCost,
        price: this.prices().get(sale.symbol)?.price ?? null,
      }
    );
  });
  private readonly today = localDay();
  private readonly sales = signal<readonly StockSale[]>([]);
  private readonly prices = signal<ReadonlyMap<string, HoldingPrice>>(new Map());
  /** Also for the patterns. */
  readonly rows = computed(() => this.sales().map((sale) => toSoldStock(sale, this.prices().get(sale.symbol), this.today)));
  protected readonly totals = computed(() => totalSold(this.rows(), this.today));

  protected readonly notable = NOTABLE_CHANGE;
  protected readonly verdicts = VERDICTS;
  protected readonly heldText = heldText;
  protected readonly returnText = soldReturnText;
  protected readonly percent = formatSignedPercent;
  protected readonly gain = gainClass;

  private readonly salesService = inject(StockSalesService);
  private readonly pricesService = inject(HoldingPricesService);
  private readonly mask = injectAmountMask();
  private readonly destroyRef = inject(DestroyRef);
  private loadSubscription?: Subscription;

  ngOnInit(): void {
    this.load();
  }

  /** What is already shown stays while loading and when it fails. */
  load(): void {
    this.loadSubscription?.unsubscribe();
    this.error.set('');
    this.loadSubscription = this.salesService
      .listSales(this.market())
      .pipe(
        tap((sales) => {
          this.sales.set(sales);
          this.loadingPrices.set(sales.length > 0);
        }),
        // Without prices, the sales still show what they earned.
        switchMap((sales) =>
          this.pricesService.getPrices(this.market(), [...new Set(sales.map(({ symbol }) => symbol))]).pipe(catchError(() => of([]))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (prices) => {
          this.loadingPrices.set(false);
          this.prices.update((known) => new Map([...known, ...prices.map((price): [string, HoldingPrice] => [price.symbol, price])]));
        },
        error: (failure: unknown) => this.error.set(apiErrorMessage(failure, `Your sold ${this.market()} stocks could not be loaded.`)),
      });
  }

  protected onChanged(): void {
    this.edited.set(null);
    this.load();
    this.changed.emit();
  }

  /** The person confirmed in the popup. */
  protected remove(sale: StockSale): void {
    this.toRemove.set(null);
    this.removingId.set(sale.id);
    this.salesService
      .deleteSale(this.market(), sale.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.removingId.set(null);
          this.onChanged();
        },
        error: (failure: unknown) => {
          this.removingId.set(null);
          this.error.set(apiErrorMessage(failure, 'The sale could not be removed.'));
        },
      });
  }

  protected verdictText(verdict: SaleVerdict): string {
    return verdict === 'unknown' && this.loadingPrices() ? 'Loading…' : VERDICTS[verdict].text;
  }

  protected money(value: number | null): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  protected signedMoney(value: number | null): string {
    return this.mask(formatSignedMoney(value, this.currency()));
  }

  protected quantity(value: number): string {
    return this.mask(formatQuantity(value));
  }
}
