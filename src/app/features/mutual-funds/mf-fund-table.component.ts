import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { MfAmc, MfFundPage, MfFundRow, MfSortKey } from '../../core/models/mutual-fund.models';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { MutualFundService } from '../../core/services/mutual-fund.service';
import { crore, percent, trend } from './mf-view';

const PAGE_SIZE = 25;

interface Column { key: MfSortKey; label: string }

/**
 * Funds of a category (or of all categories), with search, sort, a fund house filter and pages. Read from
 * folio-market-feed-svc's catalog; a click opens the fund.
 */
@Component({
  selector: 'app-mf-fund-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card research-card mf-table" [attr.aria-label]="title()">
      <div class="mf-table-head">
        <h3>{{ title() }}@if (page(); as result) { <span class="tile-note"> {{ result.total }} {{ result.total === 1 ? 'fund' : 'funds' }}</span> }</h3>
        <div class="mf-filters">
          <input type="search" aria-label="Search funds by name or fund house" placeholder="Search funds"
            [value]="query()" (input)="setQuery($event)">
          <select aria-label="Fund house" [value]="amc() ?? ''" (change)="setAmc($event)">
            <option value="">All fund houses</option>
            @for (item of amcs(); track item.code) { <option [value]="item.code">{{ item.name }}</option> }
          </select>
          <select aria-label="Sort by" [value]="sort()" (change)="setSort($event)">
            @for (column of columns; track column.key) { <option [value]="column.key">{{ column.label }}</option> }
          </select>
          <button type="button" class="research-button" [attr.aria-label]="ascending() ? 'Sorted low to high' : 'Sorted high to low'"
            (click)="flip()">{{ ascending() ? '↑ Low to high' : '↓ High to low' }}</button>
        </div>
      </div>
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }}
          <button type="button" class="research-button" (click)="reload()">Try again</button></p>
      }
      <div class="table-wrap" role="region" [attr.aria-label]="title() + ' table'" tabindex="0">
        <table>
          <thead>
            <tr>
              <th scope="col"><span class="visually-hidden">Favorite</span></th>
              <th scope="col">Fund</th>
              <th scope="col" class="num">Fund size</th>
              <th scope="col" class="num">Expense</th>
              <th scope="col" class="num">1Y</th>
              <th scope="col" class="num">3Y</th>
              <th scope="col" class="num">5Y</th>
              <th scope="col">Risk</th>
            </tr>
          </thead>
          <tbody [attr.aria-busy]="loading()">
            @for (fund of page()?.funds ?? []; track fund.schemeCode) {
              <tr>
                <td><button type="button" class="favorite-star" [attr.aria-label]="'Favorite ' + fund.name"
                  [attr.aria-pressed]="favorites().has(fund.schemeCode)" (click)="favorite.emit(fund)">{{ favorites().has(fund.schemeCode) ? '★' : '☆' }}</button></td>
                <td><button type="button" class="link-button" (click)="opened.emit(fund.schemeCode)">{{ fund.name }}</button>
                  <small class="tile-note mf-sub">{{ fund.amcName }}@if (!categoryKey()) { · {{ fund.categoryName }} }</small></td>
                <td class="num">{{ crore(fund.aumCrore) }}</td>
                <td class="num">{{ percent(fund.expenseRatio) }}</td>
                <td class="num" [attr.data-trend]="trend(fund.return1y)">{{ percent(fund.return1y) }}</td>
                <td class="num" [attr.data-trend]="trend(fund.return3y)">{{ percent(fund.return3y) }}</td>
                <td class="num" [attr.data-trend]="trend(fund.return5y)">{{ percent(fund.return5y) }}</td>
                <td>{{ fund.risk ?? '—' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="research-note">{{ loading() ? 'Loading funds…' : 'No fund matches.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (pageCount() > 1) {
        <nav class="mf-pager" aria-label="Pages">
          <button type="button" class="research-button" [disabled]="pageIndex() === 0" (click)="go(pageIndex() - 1)">‹ Previous</button>
          <span>Page {{ pageIndex() + 1 }} of {{ pageCount() }}</span>
          <button type="button" class="research-button" [disabled]="pageIndex() + 1 >= pageCount()" (click)="go(pageIndex() + 1)">Next ›</button>
        </nav>
      }
      <p class="research-note">Returns are annualised for 3 and 5 years, Direct Growth plan. Fund size is assets under
        management.</p>
    </section>
  `,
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

  readonly columns: Column[] = [
    { key: 'AUM', label: 'Fund size' }, { key: 'RETURN_1Y', label: '1Y return' }, { key: 'RETURN_3Y', label: '3Y return' },
    { key: 'RETURN_5Y', label: '5Y return' }, { key: 'EXPENSE_RATIO', label: 'Expense ratio' }, { key: 'NAME', label: 'Name' },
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
    combineLatest([toObservable(this.categoryKey), query$, toObservable(this.amc), toObservable(this.sort),
      toObservable(this.ascending), toObservable(this.pageIndex), toObservable(this.reloads)]).pipe(
      debounceTime(0),
      tap(() => {
        this.loading.set(true);
        this.error.set('');
      }),
      switchMap(([category, q, amc, sort, ascending, page]) => this.service.findFunds({
        category, q, amc, sort, ascending, page, size: PAGE_SIZE,
      }).pipe(
        map((result): MfFundPage | null => result),
        catchError((failure: unknown) => {
          this.error.set(researchErrorMessage(failure, 'The funds could not be loaded.'));
          return of(null);
        }),
      )),
      takeUntilDestroyed(),
    ).subscribe((result) => {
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
