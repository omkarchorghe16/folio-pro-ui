import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MfAmc, MfCategory, MfFundDetail, MfFundRow } from '../../core/mutual-funds/mutual-fund.models';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { CollapsedSections } from '../../shared/state/collapsed-sections';
import { MenuList, SideMenu } from '../../shared/state/side-menu';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { MenuHeadingComponent } from '../../shared/ui/menu-heading.component';
import { MfAnalysisComponent } from './mf-analysis.component';
import { MfFundDetailComponent } from './mf-fund-detail.component';
import { MfFundTableComponent } from './mf-fund-table.component';
import { MfLandingComponent } from './mf-landing.component';
import { MfPurchaseDialogComponent } from './mf-purchase-dialog.component';
import { MfStore } from './mf-store';
import { MfSyncStatusComponent } from './mf-sync-status.component';
import { GroupView, crore, viewGroups } from './mf-view';
import { MenuHomeComponent } from '../../shared/ui/menu-home.component';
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
    NgTemplateOutlet,
    ChoiceToggleComponent,
    MenuHeadingComponent,
    AppDatePipe,
    ShellComponent,
    MfAnalysisComponent,
    MfFundDetailComponent,
    MfFundTableComponent,
    MfLandingComponent,
    MfPurchaseDialogComponent,
    MfSyncStatusComponent,
    RouterLink,
    MenuHomeComponent,
    ShowTopOnChangeDirective,
  ],
  providers: [MfStore, CollapsedSections],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mutual-funds.component.html',
})
export class MutualFundsComponent implements OnInit {
  readonly store = inject(MfStore);
  private readonly route = inject(ActivatedRoute);
  readonly view = signal<MainView>({ kind: 'landing' });
  /** Where Back goes from a fund. */
  readonly previous = signal<MainView | null>(null);
  readonly openedFund = signal<MfFundDetail | null>(null);
  /** The fund whose purchase is being entered; null while the popup is closed. */
  readonly buying = signal<{ schemeCode: string; name: string } | null>(null);
  /** Name of the fund just bought, for the confirmation. */
  readonly boughtFund = signal('');
  /** The one open type, the one open category under All, and the one under Favorites: opening another closes it. */
  readonly openGroup = signal<string | null>('Equity');
  readonly openCategory = signal<string | null>(null);
  readonly openFavorite = signal<string | null>(null);

  readonly hasFavorites = computed(() => {
    const { favoriteFunds, favoriteCategories } = this.store.preferences();
    return !!favoriteFunds.length || !!favoriteCategories.length;
  });
  readonly menu: SideMenu = new SideMenu({
    name: 'Mutual Funds',
    hasLoaded: () => !this.store.isLoading(),
    hasFavorites: () => this.hasFavorites(),
    filtersRows: false,
  });
  readonly canReorder = computed(() => !!this.store.groups() && !this.menu.isFiltering() && !this.store.isLoading());
  readonly views = computed(() =>
    viewGroups(
      this.store.groups()?.groups ?? [],
      this.store.preferences().categoryOrder,
      this.menu.filter(),
      this.store.searchCategoryKeys(),
    ),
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
    this.store.load(() => [this.openCategory(), this.openFavorite()].filter((key) => key !== null));
  }

  show(view: MainView): void {
    this.view.set(view);
  }

  /** Shows the category and opens its funds in the side list, closing the one that was open; a click on the open one closes it. */
  selectCategory(category: MfCategory, event: Event): void {
    this.menu.beforeOpening(event);
    this.view.set({ kind: 'category', key: category.key });
    const open = this.menu.shownList() === 'favorites' ? this.openFavorite : this.openCategory;
    open.update((key) => (key === category.key ? null : category.key));
    this.store.loadFunds(category.key);
    if (this.menu.isFiltering()) {
      // Every type is open then; this one stays open when the filter is cleared.
      this.openGroup.set(category.group);
    }
  }

  showList(list: MenuList): void {
    this.menu.showList(list);
    this.store.search(this.menu.filter());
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
  find(text: string): void {
    this.menu.filter.set(text);
    this.store.search(text);
  }

  isGroupOpen(name: string): boolean {
    return this.menu.isFiltering() || this.openGroup() === name;
  }

  toggleGroup(name: string, event: Event): void {
    this.menu.beforeOpening(event);
    this.openGroup.update((open) => (open === name ? null : name));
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
