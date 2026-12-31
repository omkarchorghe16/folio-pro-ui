import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, catchError, concatMap, forkJoin, from, map, of, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../../../core/http/api-error';
import { MfFundDetail, MfInstalment, MfPurchase, MfSale } from '../../../core/mutual-funds/mutual-fund.models';
import { MutualFundPurchasesService } from '../../../core/mutual-funds/mutual-fund-purchases.service';
import { MutualFundSalesService } from '../../../core/mutual-funds/mutual-fund-sales.service';
import { MutualFundService } from '../../../core/mutual-funds/mutual-fund.service';
import { instalmentQuery, localDay, toEntry } from '../../mutual-funds/mf-entry';
import { monthlySips, toPositions, totalFunds } from './fund-calculations';
import { HeldFunds } from '../../dashboard/portfolio-valuation';
import { reviewSales } from './fund-sale-review';
import { NO_MONEY, applySales, totalSales } from './fund-sales';

/**
 * The person's SIPs, lump sums and sales (folio-portfolio-api) with each fund's NAV, category and sectors and the SIP instalments
 * (folio-market-feed-svc), for the widget and the tab of the Portfolio page. Provide it on the page component.
 */
@Injectable()
export class FundPortfolioStore {
  /** Until the purchases are known; the funds' details can still be on their way. */
  readonly loading = signal(true);
  readonly loadingFunds = signal(false);
  readonly error = signal('');
  readonly removeError = signal('');
  /** Without the sales, everything bought still counts as held. */
  readonly salesError = signal('');
  private readonly purchases = signal<MfPurchase[]>([]);
  readonly sales = signal<readonly MfSale[]>([]);
  /** By scheme code, also of funds that are all sold. */
  readonly funds = signal<ReadonlyMap<string, MfFundDetail>>(new Map());

  /** By purchase id; missing when an entry needs none or they could not be read. */
  private readonly instalments = signal<ReadonlyMap<number, MfInstalment[]>>(new Map());
  private readonly today = localDay();

  /** As bought, before any sale. */
  readonly entries = computed(() =>
    this.purchases().map((purchase) => toEntry(purchase, this.instalments().get(purchase.id) ?? null, this.today)),
  );
  private readonly afterSales = computed(() => applySales(this.entries(), this.sales(), this.today));
  /** What is still held. */
  readonly positions = computed(() => toPositions(this.afterSales().held, this.funds()));
  /** Without a fund that is all sold while its SIP still runs. What the money is in now is worked out from these. */
  readonly held = computed(() => this.positions().filter(({ invested }) => invested >= NO_MONEY));
  /** Newest first. */
  readonly sold = computed(() => this.afterSales().sold);
  readonly soldTotals = computed(() => totalSales(this.sold()));
  /** Whether selling was good so far, all sales together. */
  readonly salesReview = computed(() => reviewSales(this.sales(), this.funds()));
  readonly totals = computed(() => totalFunds(this.positions()));
  /** For the Mutual funds amount of the India portfolio. */
  readonly heldFunds = computed((): HeldFunds => {
    const { currentValue, valuedInvested } = this.totals();
    const held = this.held();
    const value = currentValue === null ? null : { investedAmount: valuedInvested, currentValue };
    return {
      pending: (this.loading() && !this.purchases().length) || (this.loadingFunds() && currentValue === null),
      failed: !!this.error() && !this.purchases().length,
      salesFailed: !!this.salesError(),
      count: held.length,
      hasSales: this.sold().length > 0,
      amount: held.length ? value : { investedAmount: 0, currentValue: 0 },
      leftOut: held.filter(({ invested, valuedInvested: valued }) => invested - valued >= NO_MONEY).length,
    };
  });
  /** What the running SIPs invest each month. */
  readonly monthlySips = computed(() => monthlySips(this.entries(), this.today));
  /** Entries whose units had to come from past NAVs, which could not be read. */
  readonly withoutPastNavs = computed(() =>
    this.loadingFunds()
      ? []
      : this.purchases()
          .filter((purchase) => instalmentQuery(purchase) && !this.instalments().has(purchase.id))
          .map((purchase) => purchase.fundName),
  );
  /** Funds whose details could not be loaded; they have no value and no category. */
  readonly failedFunds = computed(() =>
    this.loadingFunds()
      ? []
      : this.positions()
          .filter((position) => !position.fund)
          .map((position) => position.name),
  );

  private readonly purchasesService = inject(MutualFundPurchasesService);
  private readonly salesService = inject(MutualFundSalesService);
  private readonly fundService = inject(MutualFundService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSubscription?: Subscription;

  /** What is already shown stays while loading and when it fails. */
  load(): void {
    this.loadSubscription?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.loadSubscription = forkJoin({
      purchases: this.purchasesService.listPurchases(),
      sales: this.salesService.listSales().pipe(catchError(() => of(null))),
    })
      .pipe(
        tap(({ purchases, sales }) => {
          this.purchases.set(purchases);
          this.salesError.set(sales ? '' : 'Your sales could not be loaded, so units you sold may still count as held.');
          this.sales.update((known) => sales ?? known);
          this.loading.set(false);
          this.loadingFunds.set(purchases.length + this.sales().length > 0);
        }),
        switchMap(({ purchases }) => {
          // Also of a sale whose purchase is gone: it is still followed.
          const codes = [...new Set([...purchases, ...this.sales()].map(({ schemeCode }) => schemeCode))];
          return codes.length
            ? forkJoin({
                funds: forkJoin(codes.map((code) => this.readFund(code))),
                instalments: purchases.length ? forkJoin(purchases.map((purchase) => this.readInstalments(purchase))) : of([]),
              })
            : of({ funds: [], instalments: [] });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ funds, instalments }) => {
          this.loadingFunds.set(false);
          this.funds.update((known) => new Map([...known, ...present(funds)]));
          // Not added to the known ones: a changed entry has other instalments.
          this.instalments.set(new Map(present(instalments)));
        },
        error: (failure: unknown) => {
          this.loading.set(false);
          this.loadingFunds.set(false);
          this.error.set(apiErrorMessage(failure, 'Your mutual funds could not be loaded.'));
        },
      });
  }

  /** Deletes them on the server, one after the other; each one that is gone leaves the page, also when a later one fails. */
  remove(purchases: readonly MfPurchase[]): void {
    this.removeError.set('');
    from(purchases)
      .pipe(
        concatMap(({ id }) => this.purchasesService.deletePurchase(id).pipe(map(() => id))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (id) => this.purchases.update((all) => all.filter((other) => other.id !== id)),
        error: (failure: unknown) => this.removeError.set(apiErrorMessage(failure, 'The investment could not be removed.')),
      });
  }

  /** Deletes it on the server; its units are held again. */
  removeSale(sale: MfSale): void {
    this.removeError.set('');
    this.salesService
      .deleteSale(sale.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.sales.update((all) => all.filter((other) => other.id !== sale.id)),
        error: (failure: unknown) => this.removeError.set(apiErrorMessage(failure, 'The sale could not be removed.')),
      });
  }

  /** Null when the fund cannot be read, so that the others still show. */
  private readFund(code: string) {
    return this.fundService.getFund(code).pipe(
      map((fund): [string, MfFundDetail] | null => [code, fund]),
      catchError(() => of(null)),
    );
  }

  /** Null when the entry needs none, or when past NAVs cannot be read. */
  private readInstalments(purchase: MfPurchase) {
    const query = instalmentQuery(purchase);
    return query
      ? this.fundService.getInstalments(query).pipe(
          map((instalments): [number, MfInstalment[]] | null => [purchase.id, instalments]),
          catchError(() => of(null)),
        )
      : of(null);
  }
}

function present<T>(items: readonly (T | null)[]): T[] {
  return items.filter((item): item is T => item !== null);
}
