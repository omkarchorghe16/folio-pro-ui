import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { MfAmc, MfFundPage, MfFundRow, MfSortKey } from '../../core/mutual-funds/mutual-fund.models';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { crore, percent, trend } from './mf-view';

const PAGE_SIZE = 25;

interface Column {
  key: MfSortKey;
  label: string;
}

/**
 * Funds of a category (or of all categories), with search, sort, a fund house filter and pages. Read from
 * folio-market-feed-svc's catalog; a click opens the fund.
 */
@Component({
  selector: 'app-mf-fund-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-fund-table.component.html',
})
export class MfFundTableComponent {
  /** Null for every category. */
  readonly categoryKey = input<string | null>(null);
  readonly title = input('Funds');
  /** The fund house to start with. */
  readonly initialAmc = input<string | null>(null);
  readonly amcs = input<MfAmc[]>([]);
  readonly favorites = input<ReadonlySet<string>>(new Set());
  readonly opened = output<string>();
  readonly favorite = output<MfFundRow>();
  /** The person wants to record a purchase of the fund. */
  readonly bought = output<MfFundRow>();

  readonly columns: Column[] = [
    { key: 'AUM', label: 'Fund size' },
    { key: 'RETURN_1Y', label: '1Y return' },
    { key: 'RETURN_3Y', label: '3Y return' },
    { key: 'RETURN_5Y', label: '5Y return' },
    { key: 'EXPENSE_RATIO', label: 'Expense ratio' },
    { key: 'NAME', label: 'Name' },
  ];
  readonly query = signal('');
  readonly amc = signal<string | null>(null);
  readonly sort = signal<MfSortKey>('AUM');
  readonly ascending = signal(false);
  readonly pageIndex = signal(0);
  private readonly reloads = signal(0);
  readonly page = signal<MfFundPage | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly pageCount = computed(() => Math.ceil((this.page()?.total ?? 0) / PAGE_SIZE));

  readonly crore = crore;
  readonly percent = percent;
  readonly trend = trend;

  private readonly service = inject(MutualFundService);

  constructor() {
    // A new category or fund house starts over with no search.
    effect(() => {
      this.categoryKey();
      const amc = this.initialAmc();
      untracked(() => {
        this.query.set('');
        this.amc.set(amc);
        this.pageIndex.set(0);
      });
    });
    const query$ = toObservable(this.query).pipe(debounceTime(250), distinctUntilChanged());
    combineLatest([
      toObservable(this.categoryKey),
      query$,
      toObservable(this.amc),
      toObservable(this.sort),
      toObservable(this.ascending),
      toObservable(this.pageIndex),
      toObservable(this.reloads),
    ])
      .pipe(
        debounceTime(0),
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap(([category, q, amc, sort, ascending, page]) =>
          this.service
            .findFunds({
              category,
              q,
              amc,
              sort,
              ascending,
              page,
              size: PAGE_SIZE,
            })
            .pipe(
              map((result): MfFundPage | null => result),
              catchError((failure: unknown) => {
                this.error.set(researchErrorMessage(failure, 'The funds could not be loaded.'));
                return of(null);
              }),
            ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        this.page.set(result);
      });
  }

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  setAmc(event: Event): void {
    this.amc.set((event.target as HTMLSelectElement).value || null);
    this.pageIndex.set(0);
  }

  setSort(event: Event): void {
    const sort = (event.target as HTMLSelectElement).value as MfSortKey;
    this.sort.set(sort);
    // Low costs and names read best from the top; sizes and returns from the largest.
    this.ascending.set(sort === 'EXPENSE_RATIO' || sort === 'NAME');
    this.pageIndex.set(0);
  }

  flip(): void {
    this.ascending.update((value) => !value);
    this.pageIndex.set(0);
  }

  go(page: number): void {
    this.pageIndex.set(page);
  }

  reload(): void {
    this.reloads.update((count) => count + 1);
  }
}
