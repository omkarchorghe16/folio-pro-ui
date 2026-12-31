import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../../core/http/api-error';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { StockSale, StockSaleChangeRequest } from '../../../core/portfolio/stock-sales.models';
import { StockSalesService } from '../../../core/portfolio/stock-sales.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../../shared/ui/error-banner.component';
import {
  currencySymbol,
  formatExactQuantity,
  formatMoney,
  formatQuantity,
  formatSignedPercent,
  parseDecimal,
} from '../../dashboard/dashboard-format';
import { localDay } from '../../mutual-funds/mf-entry';
import { profitOf } from '../mutual-funds/fund-calculations';
import { SaleFigures, SaleMode } from '../sale-figures';

const MAX_INTEGER_DIGITS = 12;
const SHARE_DECIMALS = 8;
const PRICE_DECIMALS = 6;
const AMOUNT_DECIMALS = 2;

/** What is sold. For a sale that is changed, `held` is what is still held now, without the shares of that sale. */
export interface SaleTarget {
  /** Null when a saved sale is changed. */
  holdingId: number | null;
  symbol: string;
  name: string;
  held: number;
  averageCost: number;
  /** The latest price; null when it is not known. */
  price: number | null;
}

/** Records that all or some shares of a holding were sold, or changes such a sale. The holding changes with it on the server. */
@Component({
  selector: 'app-stock-sale-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-sale-dialog.component.html',
  styleUrl: '../sale-dialog.scss',
})
export class StockSaleDialogComponent implements OnInit {
  readonly market = input.required<WatchlistMarket>();
  readonly target = input.required<SaleTarget>();
  /** The sale to change; null for a new one. */
  readonly sale = input<StockSale | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly today = localDay();
  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly amountLabel = computed(() => `Amount received (${currencySymbol(this.currency())})`);
  protected readonly modes: readonly { mode: SaleMode; name: string }[] = [
    { mode: 'units', name: 'Shares' },
    { mode: 'amount', name: 'Amount' },
    { mode: 'all', name: 'Everything' },
  ];
  protected readonly saleDate = signal(this.today);
  protected readonly boughtDate = signal('');
  protected readonly price = signal('');
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  private readonly available = computed(() => rounded(this.target().held + (this.sale()?.quantity ?? 0)));
  protected readonly availableText = computed(() => formatExactQuantity(this.available()));
  protected readonly figures = new SaleFigures(
    this.available,
    computed(() => parseDecimal(this.price(), MAX_INTEGER_DIGITS, PRICE_DECIMALS)),
    SHARE_DECIMALS,
  );
  private readonly result = computed(() => this.read());
  /** What the sale earns, and what is left of the holding after it. */
  protected readonly preview = computed(() => this.describe());

  private readonly salesService = inject(StockSalesService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const sale = this.sale();
    const price = sale ? sale.amount / sale.quantity : this.target().price;
    this.price.set(price ? price.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: AMOUNT_DECIMALS }) : '');
    if (sale) {
      this.saleDate.set(sale.saleDate);
      this.boughtDate.set(sale.boughtDate ?? '');
      this.figures.fill(sale.quantity, sale.amount);
    }
  }

  protected textOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected setPrice(event: Event): void {
    this.price.set(this.textOf(event));
    // Another price means another amount, also when the amount was typed or saved before.
    this.figures.setOther('');
    this.figures.refill();
    this.error.set('');
  }

  protected setMode(event: Event): void {
    this.figures.setMode(this.textOf(event) as SaleMode);
    this.error.set('');
  }

  protected setMain(event: Event): void {
    this.figures.setMain(this.textOf(event));
    this.error.set('');
  }

  protected setOther(event: Event): void {
    this.figures.setOther(this.textOf(event));
    this.error.set('');
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const { request, problem } = this.result();
    this.error.set(problem);
    const { holdingId } = this.target();
    const sale = this.sale();
    if (!request || (!sale && holdingId === null)) {
      return;
    }
    this.saving.set(true);
    const call = sale
      ? this.salesService.updateSale(this.market(), sale.id, request)
      : this.salesService.createSale(this.market(), { holdingId: holdingId!, ...request });
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.saved.emit(),
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(failure, 'Your sale could not be saved.'));
      },
    });
  }

  private read(): { request: StockSaleChangeRequest | null; problem: string } {
    const saleDate = this.saleDate();
    const boughtDate = this.boughtDate() || null;
    const quantity = parseDecimal(this.figures.unitsText(), MAX_INTEGER_DIGITS, SHARE_DECIMALS);
    const amount = parseDecimal(this.figures.amountText(), MAX_INTEGER_DIGITS, AMOUNT_DECIMALS);
    const refuse = (problem: string) => ({ request: null, problem });
    if (!saleDate || saleDate > this.today) {
      return refuse('Enter the date of the sale, today or earlier.');
    }
    if (boughtDate && boughtDate > saleDate) {
      return refuse('The date you bought them must be on or before the date of the sale.');
    }
    if (!amount && this.figures.mode() === 'amount') {
      return refuse('Enter the amount you received, above 0 with at most 2 decimals.');
    }
    if (!quantity) {
      return refuse('Shares must be a number above 0 with at most 8 decimals.');
    }
    if (quantity > this.available()) {
      return refuse(`You can sell at most ${this.availableText()} shares.`);
    }
    if (!amount) {
      return refuse('Enter the selling price or the amount you received, above 0 with at most 2 decimals.');
    }
    return { request: { saleDate, boughtDate, quantity, amount }, problem: '' };
  }

  private describe(): string[] {
    const { request } = this.result();
    if (!request) {
      return [];
    }
    const { averageCost, price } = this.target();
    const money = (value: number): string => formatMoney(value, this.currency());
    const cost = request.quantity * (this.sale()?.averageCost ?? averageCost);
    const { profit, profitPercent } = profitOf(request.amount, cost);
    const percent = profitPercent === null ? '' : ` (${formatSignedPercent(profitPercent)})`;
    const earned = `These shares cost ${money(cost)}: a ${(profit ?? 0) < 0 ? 'loss' : 'profit'} of ${money(Math.abs(profit ?? 0))}${percent}.`;
    const left = rounded(this.available() - request.quantity);
    if (!left) {
      return [earned, `After this sale you hold no ${this.target().symbol}.`];
    }
    const worth = price === null ? '' : `, now worth ${money(left * price)}`;
    return [earned, `After this sale you hold ${formatQuantity(left)} shares${worth}.`];
  }
}

/** Without the noise of adding decimals in binary. */
function rounded(quantity: number): number {
  return Number(quantity.toFixed(SHARE_DECIMALS));
}
