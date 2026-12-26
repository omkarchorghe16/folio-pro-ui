import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { currentUserId } from '../../core/auth/current-user';
import { apiErrorMessage } from '../../core/http/api-error';
import { StockHolding } from '../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../core/portfolio/stock-holdings.service';
import { WatchlistItem, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { StockHoldingDialogComponent, SymbolChoice } from '../dashboard/stock-holding-dialog.component';

/**
 * Buying a watchlist stock: reads the market's holdings first, so that a stock already held opens with its numbers and is
 * updated, and any other is added.
 */
@Component({
  selector: 'app-buy-stock-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent, StockHoldingDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isLoaded()) {
      <app-stock-holding-dialog
        [market]="market()"
        [holding]="held()"
        [preset]="choice()"
        [currentPrice]="item().price ?? null"
        (closed)="closed.emit()"
        (saved)="onSaved()"
      />
    } @else {
      <app-dialog heading="Add to portfolio" (closed)="closed.emit()">
        @if (error()) {
          <app-error-banner [message]="error()" />
        } @else {
          <p role="status">Checking your portfolio…</p>
        }
        <footer>
          @if (error()) {
            <button type="button" class="research-button" (click)="load()">Try again</button>
          }
          <button type="button" class="research-button" (click)="closed.emit()">Cancel</button>
        </footer>
      </app-dialog>
    }
  `,
})
export class BuyStockDialogComponent implements OnInit {
  readonly market = input.required<WatchlistMarket>();
  readonly item = input.required<WatchlistItem>();
  readonly isEtf = input(false);
  readonly closed = output<void>();
  /** What was done, to tell the person. */
  readonly saved = output<string>();

  readonly isLoaded = signal(false);
  readonly error = signal('');
  readonly held = signal<StockHolding | null>(null);
  readonly choice = computed<SymbolChoice>(() => ({
    symbol: plainSymbol(this.item().symbol),
    name: (this.item().name || this.item().symbol).slice(0, 160),
    assetType: this.isEtf() ? 'ETF' : 'STOCK',
  }));

  private readonly holdingsService = inject(StockHoldingsService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.holdingsService
      .listHoldings(currentUserId(), this.market())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (holdings) => {
          this.held.set(holdings.find((holding) => plainSymbol(holding.symbol) === this.choice().symbol) ?? null);
          this.isLoaded.set(true);
        },
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Your portfolio could not be read.')),
      });
  }

  onSaved(): void {
    this.saved.emit(`${this.choice().symbol} was ${this.held() ? 'updated' : 'added'} in your ${this.market()} portfolio.`);
  }
}

/** As the portfolio keeps it: upper case, without the NSE or BSE suffix. */
function plainSymbol(symbol: string): string {
  return symbol
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO)$/, '');
}
