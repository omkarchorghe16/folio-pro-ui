import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { currentUserId } from '../../../core/auth/current-user';
import { apiErrorMessage } from '../../../core/http/api-error';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { StockPurchaseRequest } from '../../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../../core/portfolio/stock-holdings.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../../shared/ui/error-banner.component';
import { formatMoney, formatQuantity, parseDecimal } from '../../dashboard/dashboard-format';
import { HoldingRow } from '../../dashboard/holding-calculations';

const MAX_INTEGER_DIGITS = 12;
const SHARE_DECIMALS = 8;
const PRICE_DECIMALS = 6;

/** Adds shares that were bought to a holding. It stays one holding, with the average price of all its shares. */
@Component({
  selector: 'app-stock-purchase-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="'Buy ' + row().holding.symbol" [dismissible]="!saving()" (closed)="closed.emit()">
      <p>{{ row().holding.symbol }} · {{ row().holding.name }}</p>
      <form (submit)="save($event)" novalidate>
        <label
          >Shares bought
          <input type="text" inputmode="decimal" autocomplete="off" [value]="quantity()" (input)="type(quantity, $event)" />
        </label>
        <label
          >Price paid per share ({{ currency() }})
          <input type="text" inputmode="decimal" autocomplete="off" [value]="price()" (input)="type(price, $event)" />
        </label>
        <div role="status">
          @for (line of preview(); track $index) {
            <p class="dialog-hint">{{ line }}</p>
          }
        </div>
        <p class="dialog-hint">The shares are added to the ones you hold. This only records what you bought; no order is placed.</p>
        <app-error-banner [message]="error()" />
        <footer class="dialog-actions">
          <button type="button" class="secondary-button" [disabled]="saving()" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="primary-button" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save purchase' }}</button>
        </footer>
      </form>
    </app-dialog>
  `,
  styleUrl: '../sale-dialog.scss',
})
export class StockPurchaseDialogComponent implements OnInit {
  readonly market = input.required<WatchlistMarket>();
  readonly row = input.required<HoldingRow>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly quantity = signal('');
  protected readonly price = signal('');
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  private readonly typed = computed(() => ({
    quantity: parseDecimal(this.quantity(), MAX_INTEGER_DIGITS, SHARE_DECIMALS),
    price: parseDecimal(this.price(), MAX_INTEGER_DIGITS, PRICE_DECIMALS),
  }));
  private readonly request = computed((): StockPurchaseRequest | null => {
    const { quantity, price } = this.typed();
    return quantity && price ? { quantity, price } : null;
  });
  /** What the purchase costs, and the holding after it. */
  protected readonly preview = computed((): string[] => {
    const request = this.request();
    if (!request) {
      return [];
    }
    const { quantity, averageCost } = this.row().holding;
    const held = quantity ?? 0;
    const cost = request.quantity * request.price;
    const together = held + request.quantity;
    const money = (value: number): string => formatMoney(value, this.currency());
    return [
      `You pay ${money(cost)}.`,
      `After this you hold ${formatQuantity(together)} shares, bought for ${money((held * averageCost + cost) / together)} each on average (now ${money(averageCost)}).`,
    ];
  });

  private readonly holdingsService = inject(StockHoldingsService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const latest = this.row().price;
    this.price.set(latest ? latest.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 2 }) : '');
  }

  protected type(field: typeof this.quantity, event: Event): void {
    field.set((event.target as HTMLInputElement).value);
    this.error.set('');
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const request = this.request();
    if (!request) {
      this.error.set(
        this.typed().quantity
          ? 'Enter the price you paid per share, above 0 with at most 6 decimals.'
          : 'Shares must be a number above 0 with at most 8 decimals.',
      );
      return;
    }
    this.saving.set(true);
    this.holdingsService
      .buyMore(currentUserId(), this.market(), this.row().holding.id, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.saved.emit(),
        error: (failure: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(failure, 'Your purchase could not be saved.'));
        },
      });
  }
}
