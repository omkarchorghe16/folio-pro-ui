import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, distinctUntilChanged, map, of, scan, startWith, switchMap } from 'rxjs';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { CompanySizesService } from '../../core/portfolio/company-sizes.service';
import { currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { MISSING, formatMoney } from './dashboard-format';
import { AllocationBasis, HoldingsState } from './sector-allocation-calculations';
import { SIZE_NAMES, SizeGroup, SizeSlice, allocateBySize } from './size-allocation-calculations';
import { SizePicks } from './size-picks';

const NO_COMPANIES: ReadonlyMap<string, number> = new Map();
const NO_TYPES: ReadonlyMap<string, readonly string[]> = new Map();

/** One country's stocks and ETFs by the size of the companies: large, mid and small cap. */
@Component({
  selector: 'app-size-allocation-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './size-allocation-card.component.html',
  styleUrls: ['./sector-allocation-card.component.scss', './size-allocation-card.component.scss'],
})
export class SizeAllocationCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly state = input<HoldingsState | null>(null);
  readonly basis = input.required<AllocationBasis>();

  protected readonly missing = MISSING;
  protected readonly choices = Object.entries(SIZE_NAMES).map(([size, name]) => ({ size, name }));
  protected readonly headingId = computed(() => `sizes-${this.market().toLowerCase()}`);
  protected readonly currency = computed(() => currencyOf(this.market()));

  private readonly companySizesService = inject(CompanySizesService);
  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly picks = inject(SizePicks);
  private readonly mask = injectAmountMask();
  private readonly market$ = toObservable(this.market);
  /** One text, so that new prices of the same stocks do not ask again. */
  private readonly companies$ = toObservable(computed(() => this.symbolsOf('STOCK'))).pipe(distinctUntilChanged());
  private readonly etfs$ = toObservable(computed(() => this.symbolsOf('ETF'))).pipe(distinctUntilChanged());

  private readonly companies = toSignal(
    combineLatest([this.market$, this.companies$]).pipe(
      switchMap(([market, symbols]) =>
        this.companySizesService.watch(market, symbols ? symbols.split(' ') : []).pipe(
          scan((known, latest) => new Map([...known, ...latest]), NO_COMPANIES),
          startWith(NO_COMPANIES),
          catchError(() => of(NO_COMPANIES)),
        ),
      ),
    ),
    { initialValue: NO_COMPANIES },
  );
  private readonly etfTypes = toSignal(
    combineLatest([this.market$, this.etfs$.pipe(map(Boolean), distinctUntilChanged())]).pipe(
      switchMap(([market, hasEtfs]) =>
        hasEtfs
          ? this.etfCatalogService.getCatalog(market).pipe(
              map(({ categories, etfs }) => {
                const types = categories.filter(({ kind }) => kind === 'TYPE');
                return new Map(
                  etfs.map(({ id, symbol }) => [symbol, types.filter(({ etfIds }) => etfIds.includes(id)).map(({ name }) => name)]),
                );
              }),
              catchError(() => of(NO_TYPES)),
            )
          : of(NO_TYPES),
      ),
    ),
    { initialValue: NO_TYPES },
  );

  protected readonly allocation = computed(() =>
    allocateBySize(this.market(), this.state()?.rows ?? [], this.basis(), {
      companies: this.companies(),
      etfTypes: this.etfTypes(),
      picked: this.picks.of(this.market()),
    }),
  );
  protected readonly unknown = computed(() => this.allocation().slices.find(({ size }) => size === null) ?? null);
  protected readonly emptyText = computed(() => {
    const state = this.state();
    if (state?.failed) {
      return 'Not available.';
    }
    if (!state || state.loading) {
      return 'Loading…';
    }
    return state.rows.length ? 'No amounts to show yet.' : `No ${this.market()} stocks or ETFs yet. Add them in the table below.`;
  });
  protected readonly limits = computed(() =>
    this.market() === 'US'
      ? 'Large: from 10 billion dollars. Mid: from 2 billion. Small: below.'
      : 'Large: from about ₹1.06 lakh crore. Mid: from about ₹33,600 crore. Small: below (AMFI, June 2026).',
  );

  protected nameOf({ size }: SizeSlice): string {
    return size ? SIZE_NAMES[size] : 'Size not set';
  }

  protected symbols({ holdings }: SizeSlice): string {
    return holdings.map(({ symbol }) => symbol).join(', ') || 'None';
  }

  protected pickedFor(symbol: string): SizeGroup | '' {
    return this.picks.of(this.market())[symbol] ?? '';
  }

  protected pick(symbol: string, event: Event): void {
    this.picks.pick(this.market(), symbol, ((event.target as HTMLSelectElement).value || null) as SizeGroup | null);
  }

  protected money(value: number): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  protected percent(share: number): string {
    return `${share.toFixed(1)}%`;
  }

  private symbolsOf(assetType: 'STOCK' | 'ETF'): string {
    return (this.state()?.rows ?? [])
      .filter(({ holding }) => holding.assetType === assetType)
      .map(({ holding }) => holding.symbol)
      .sort()
      .join(' ');
  }
}
