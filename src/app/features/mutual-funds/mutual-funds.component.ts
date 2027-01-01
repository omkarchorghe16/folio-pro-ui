import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MfAmc, MfCategory, MfFundDetail, MfFundRow } from '../../core/mutual-funds/mutual-fund.models';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { toggled } from '../../shared/utils/sets';
import { MfAnalysisComponent } from './mf-analysis.component';
import { MfFundDetailComponent } from './mf-fund-detail.component';
import { MfFundTableComponent } from './mf-fund-table.component';
import { MfLandingComponent } from './mf-landing.component';
import { MfPurchaseDialogComponent } from './mf-purchase-dialog.component';
import { MfStore } from './mf-store';
import { MfSyncStatusComponent } from './mf-sync-status.component';
import { GroupView, crore, viewGroups } from './mf-view';
import { ShowTopOnChangeDirective } from '../../shared/directives/show-top-on-change.directive';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

/** What the main area shows. */
type MainView =
  { kind: 'landing' } | { kind: 'category'; key: string } | { kind: 'amc'; code: string; name: string } | { kind: 'fund'; code: string };

/**
 * Mutual Funds page (India): every fund Groww lists, grouped by type (Equity, Debt, Hybrid…) and category, with the
 * largest funds and fund houses, each fund's details and AI analyses of a category or a fund. The catalog comes from
 * folio-market-feed-svc's own tables (a background sync fills them from Groww); favorites and order are saved per user
 * by folio-portfolio-api. Styles: _sectors.scss and _mutual-funds.scss.
 */
@Component({
  selector: 'app-mutual-funds',
  standalone: true,
  imports: [
    AppDatePipe,
    ShellComponent,
    MfAnalysisComponent,
    MfFundDetailComponent,
    MfFundTableComponent,
    MfLandingComponent,
    MfPurchaseDialogComponent,
    MfSyncStatusComponent,
    RouterLink,
    ShowTopOnChangeDirective,
  ],
  providers: [MfStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mutual-funds.component.html',
})
export class MutualFundsComponent implements OnInit {
  readonly store = inject(MfStore);
  private readonly route = inject(ActivatedRoute);
  readonly filter = signal('');
  readonly view = signal<MainView>({ kind: 'landing' });
  /** Where Back goes from a fund. */
  readonly previous = signal<MainView | null>(null);
  readonly openedFund = signal<MfFundDetail | null>(null);
  /** The fund whose purchase is being entered; null while the popup is closed. */
  readonly buying = signal<{ schemeCode: string; name: string } | null>(null);
  /** Name of the fund just bought, for the confirmation. */
  readonly boughtFund = signal('');
  private readonly openGroups = signal<ReadonlySet<string>>(new Set(['Equity']));
  private readonly openCategories = signal<ReadonlySet<string>>(new Set());

  readonly isFiltering = computed(() => !!this.filter().trim());
  readonly canReorder = computed(() => !!this.store.groups() && !this.isFiltering() && !this.store.isLoading());
  readonly views = computed(() =>
    viewGroups(this.store.groups()?.groups ?? [], this.store.preferences().categoryOrder, this.filter(), this.store.searchCategoryKeys()),
  );
  readonly currentCategory = computed(() => {
    const view = this.view();
    return view.kind === 'category' ? (this.store.categoryByKey().get(view.key) ?? null) : null;
  });
  readonly currentAmc = computed(() => {
    const view = this.view();
    return view.kind === 'amc' ? view : null;
  });
  readonly currentFundCode = computed(() => {
    const view = this.view();
    return view.kind === 'fund' ? view.code : null;
  });

  readonly crore = crore;

  readonly reorder = new RowReorder({
    canReorder: () => this.canReorder(),
    snapshot: () => this.store.preferences(),
    restore: (preferences) => this.store.preferences.set(preferences),
  });

  ngOnInit(): void {
    this.load();
    // A link from another page, such as the Portfolio page, opens one fund.
    const asked = this.route.snapshot.queryParamMap.get('fund');
    if (asked) {
      this.openFund(asked);
    }
  }

  load(): void {
    this.store.load(() => this.openCategories());
  }

  show(view: MainView): void {
    this.view.set(view);
  }

  /** Shows the category and opens or closes its funds in the side list. */
  selectCategory(category: MfCategory): void {
    this.view.set({ kind: 'category', key: category.key });
    this.openCategories.update((keys) => toggled(keys, category.key));
    if (this.openCategories().has(category.key)) {
      this.openGroups.update((names) => new Set([...names, category.group]));
      this.store.loadFunds(category.key);
    }
  }

  openFund(schemeCode: string): void {
    const current = this.view();
    if (current.kind !== 'fund') {
      this.previous.set(current);
    }
    this.view.set({ kind: 'fund', code: schemeCode });
  }

  openAmc(amc: MfAmc): void {
    this.view.set({ kind: 'amc', code: amc.code, name: amc.name });
  }

  fundLoaded(fund: MfFundDetail): void {
    this.openedFund.set(fund);
  }

  buy(fund: { schemeCode: string; name: string }): void {
    this.boughtFund.set('');
    this.buying.set(fund);
  }

  purchaseSaved(name: string): void {
    this.buying.set(null);
    this.boughtFund.set(name);
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** The find box: filters the types and categories at once and searches fund names and fund houses. */
  find(event: Event): void {
    const text = this.textOf(event);
    this.filter.set(text);
    this.store.search(text);
  }

  isGroupOpen(name: string): boolean {
    return this.isFiltering() || this.openGroups().has(name);
  }

  toggleGroup(name: string): void {
    this.openGroups.update((names) => toggled(names, name));
  }

  isCategoryOpen(key: string): boolean {
    return this.openCategories().has(key);
  }

  isCurrentCategory(key: string): boolean {
    return this.currentCategory()?.key === key;
  }

  isCurrentFund(code: string): boolean {
    return this.currentFundCode() === code;
  }

  /** A category moves within its own type; the whole order is saved. */
  categoryRow(groupView: GroupView, category: MfCategory): ReorderableRow<string> {
    const group = groupView.group.name;
    return {
      key: `c:${category.key}`,
      id: category.key,
      ids: () => this.store.categoryKeysOf(group),
      selector: (key) => `[data-category-row="${key}"]`,
      moveTo: (place) => this.store.moveCategory(group, category.key, place),
      save: () => this.store.saveCategoryOrder(group, category),
    };
  }

  fundRow(category: MfCategory, fund: MfFundRow): ReorderableRow<string> {
    return {
      key: `f:${fund.schemeCode}`,
      id: fund.schemeCode,
      ids: () => this.store.fundsOf(category.key).map((other) => other.schemeCode),
      selector: (code) => `[data-fund-row="${code}"]`,
      moveTo: (place) => this.store.moveFund(category.key, fund.schemeCode, place),
      save: () => this.store.saveFundOrder(category, fund),
    };
  }
}
