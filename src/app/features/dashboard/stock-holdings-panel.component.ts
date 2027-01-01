import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, filter, interval } from 'rxjs';
import { currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { HoldingPrice, StockHolding } from '../../core/portfolio/stock-holdings.models';
import { HoldingDatesService } from '../../core/holding-dates/holding-dates.service';
import { daysLeftText } from '../../core/holding-dates/upcoming-dates';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { HoldingPricesService } from '../../core/portfolio/holding-prices.service';
import { StockHoldingsService } from '../../core/portfolio/stock-holdings.service';
import { StockLinkComponent } from '../../shared/components/stock-link/stock-link.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ConfirmDialogComponent } from '../../shared/ui/confirm-dialog.component';
import { MISSING, formatMoney, formatQuantity, formatSignedMoney, formatSignedPercent, gainClass } from './dashboard-format';
import { StockPurchaseDialogComponent } from '../portfolio/holdings/stock-purchase-dialog.component';
import { SaleTarget, StockSaleDialogComponent } from '../portfolio/holdings/stock-sale-dialog.component';
import { HoldingRow, priceTimes, toHoldingRow, totalHoldings } from './holding-calculations';
import { HoldingsState } from './sector-allocation-calculations';
import { StockHoldingDialogComponent } from './stock-holding-dialog.component';
import { currentUserId } from '../../core/auth/current-user';

const INDIA_REFRESH_MS = 60_000;

/** One country's stocks and ETFs, valued with the latest prices of folio-market-feed-svc. */
@Component({
  selector: 'app-stock-holdings-panel',
  standalone: true,
  imports: [
    BadgeComponent,
    ConfirmDialogComponent,
    StockHoldingDialogComponent,
    StockLinkComponent,
    StockPurchaseDialogComponent,
    StockSaleDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-holdings-panel.component.html',
  styleUrl: './stock-holdings-panel.component.scss',
})
export class StockHoldingsPanelComponent implements OnInit {
  readonly market = input.required<WatchlistMarket>();

  /** Shares were sold, so there is a new sale to show. */
  readonly sold = output<void>();

  /** Marks a holding that has a date within a week. */
  protected readonly dates = inject(HoldingDatesService);
  protected readonly daysLeft = daysLeftText;
  readonly missing = MISSING;
  readonly holdings = signal<StockHolding[]>([]);
  readonly loading = signal(true);
  readonly loadingPrices = signal(false);
  readonly error = signal('');
  readonly priceError = signal('');
  readonly removingId = signal<number | null>(null);
  /** The holding the popup asks about; null while it is closed. */
  readonly holdingToRemove = signal<StockHolding | null>(null);
  readonly dialogOpen = signal(false);
  readonly editedHolding = signal<StockHolding | null>(null);
  /** The row more is bought of; null while the popup is closed. */
  readonly toBuy = signal<HoldingRow | null>(null);
  /** The row being sold; null while the popup is closed. */
  readonly toSell = signal<HoldingRow | null>(null);
  readonly saleTarget = computed((): SaleTarget | null => {
    const row = this.toSell();
    return (
      row && {
        holdingId: row.holding.id,
        symbol: row.holding.symbol,
        name: row.holding.name,
        held: row.holding.quantity ?? 0,
        averageCost: row.holding.averageCost,
        price: row.price,
      }
    );
  });
  private readonly pricesBySymbol = signal<ReadonlyMap<string, HoldingPrice>>(new Map());

  readonly currency = computed(() => currencyOf(this.market()));
  readonly headingId = computed(() => `holdings-${this.market().toLowerCase()}`);
  readonly priceNote = computed(() =>
    this.market() === 'India'
      ? 'Live NSE prices from Upstox, refreshed every minute while the market is open.'
      : 'Latest saved US prices, refreshed in the background.',
  );
  readonly rows = computed(() => this.holdings().map((holding) => toHoldingRow(holding, this.pricesBySymbol().get(holding.symbol))));
  /** When the prices are from, shown once under Price. */
  readonly times = computed(() => priceTimes(this.rows()));
  readonly totals = computed(() => totalHoldings(this.rows()));
  /** For the sector allocation, which shows the same holdings. */
  readonly state = computed<HoldingsState>(() => ({
    rows: this.rows(),
    loading: this.loading(),
    failed: !!this.error() && !this.holdings().length,
    pricing: this.loadingPrices(),
  }));

  private readonly mask = injectAmountMask();
  private readonly stockHoldingsService = inject(StockHoldingsService);
  private readonly holdingPricesService = inject(HoldingPricesService);
  private readonly destroyRef = inject(DestroyRef);
  private priceSubscription?: Subscription;

  ngOnInit(): void {
    this.loadHoldings();
    if (this.market() === 'India') {
      interval(INDIA_REFRESH_MS)
        .pipe(
          filter(() => !document.hidden && !this.loadingPrices() && this.holdingPricesService.isNseOpen()),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(() => this.loadPrices());
    }
  }

  money(value: number | null): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  signedMoney(value: number | null): string {
    return this.mask(formatSignedMoney(value, this.currency()));
  }

  percent(value: number | null): string {
    return formatSignedPercent(value);
  }

  quantity(value: number | null | undefined): string {
    return this.mask(formatQuantity(value));
  }

  gain(value: number | null): string {
    return gainClass(value);
  }

  openDialog(holding: StockHolding | null): void {
    this.editedHolding.set(holding);
    this.dialogOpen.set(true);
  }

  onSaved(): void {
    this.dialogOpen.set(false);
    this.loadHoldings();
  }

  onBought(): void {
    this.toBuy.set(null);
    this.loadHoldings();
  }

  onSold(): void {
    this.toSell.set(null);
    this.loadHoldings();
    this.sold.emit();
  }

  /** The person confirmed in the popup. */
  confirmRemove(): void {
    const holding = this.holdingToRemove();
    if (!holding) {
      return;
    }
    this.holdingToRemove.set(null);
    this.removingId.set(holding.id);
    this.stockHoldingsService.deleteHolding(currentUserId(), this.market(), holding.id).subscribe({
      next: () => {
        this.removingId.set(null);
        this.loadHoldings();
      },
      error: (error: unknown) => {
        this.removingId.set(null);
        this.error.set(apiErrorMessage(error, `${holding.symbol} could not be removed.`));
      },
    });
  }

  loadHoldings(): void {
    this.loading.set(true);
    this.error.set('');
    this.stockHoldingsService
      .listHoldings(currentUserId(), this.market())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (holdings) => {
          this.loading.set(false);
          this.holdings.set(holdings);
          this.loadPrices();
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, `${this.market()} holdings could not be loaded.`));
        },
      });
  }

  /** Keeps the last known prices on screen while loading and when the request fails. */
  loadPrices(): void {
    this.priceSubscription?.unsubscribe();
    this.loadingPrices.set(true);
    this.priceSubscription = this.holdingPricesService
      .getPrices(
        this.market(),
        this.holdings().map((holding) => holding.symbol),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (prices) => {
          this.priceError.set('');
          this.pricesBySymbol.update(
            (current) => new Map([...current, ...prices.map((price): [string, HoldingPrice] => [price.symbol, price])]),
          );
        },
        error: () => {
          this.loadingPrices.set(false);
          this.priceError.set(`${this.market()} prices could not be loaded from the market data service (port 8082).`);
        },
        complete: () => this.loadingPrices.set(false),
      });
  }
}
