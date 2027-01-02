import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Etf, EtfGroup, EtfMarket } from '../../core/etf/etf.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { CollapsedSections } from '../../shared/state/collapsed-sections';
import { SideMenu } from '../../shared/state/side-menu';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { MenuHeadingComponent } from '../../shared/ui/menu-heading.component';
import { MenuHomeComponent } from '../../shared/ui/menu-home.component';
import { showTop } from '../../shared/utils/show-top';
import { EtfAnalysisComponent } from './etf-analysis.component';
import { EtfCatalogStore } from './etf-catalog-store';
import { EtfCsvActionsComponent } from './etf-csv-actions.component';
import { EtfDialogComponent } from './etf-dialog.component';
import { EtfLandingComponent } from './etf-landing.component';
import { EtfQuickLookComponent } from './etf-quick-look.component';
import { EtfTypeAnalysisComponent } from './etf-type-analysis.component';
import { viewGroups } from './etf-view';

/**
 * ETF page: the ETFs of the US or India grouped by type (S&P 500, Nifty 50, Gold…), laid out like the
 * Sectors page. Groups, ETFs, order and favorites are saved by folio-portfolio-api. Styles: src/styles.
 */
@Component({
  selector: 'app-etf',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ChoiceToggleComponent,
    MenuHeadingComponent,
    ShellComponent,
    MenuHomeComponent,
    LandingCardComponent,
    EtfLandingComponent,
    EtfDialogComponent,
    EtfTypeAnalysisComponent,
    EtfAnalysisComponent,
    EtfQuickLookComponent,
    EtfCsvActionsComponent,
  ],
  providers: [EtfCatalogStore, CollapsedSections],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './etf.component.html',
})
export class EtfComponent implements OnInit {
  /** Only admins add ETF types and import CSV files; everyone else can export, favorite, reorder and read. */
  readonly isAdmin = inject(AuthService).isAdmin;

  readonly store = inject(EtfCatalogStore);
  readonly market = this.store.market;
  readonly notice = signal('');
  readonly selectedId = signal<number | null>(null);
  /** The ETF type whose analysis is shown; it replaces the selected ETF. */
  readonly selectedTypeId = signal<number | null>(null);
  /** The one open type of each list: opening another closes it. */
  readonly openGroup = signal<number | null>(null);
  readonly openFavorite = signal<number | null>(null);
  /** Whether the dialog to add an ETF type is open. */
  readonly dialog = signal(false);

  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.store.catalog() && !this.menu.isFiltering() && !this.store.isLoading());
  /** Every type that matches the filter, with its ETFs. */
  readonly views = computed(() => viewGroups(this.store.allGroups(), this.store.etfById(), this.menu.filter()));
  /** The favorite types with their ETFs. They are under All too. */
  readonly favoriteViews = computed(() => this.views().filter((view) => view.group.favorite));
  /** The starred ETFs, each once, by ticker. They also stay under their own types. */
  readonly favoriteEtfs = computed(() =>
    (this.store.catalog()?.etfs ?? []).filter((etf) => etf.favorite).sort((first, second) => first.symbol.localeCompare(second.symbol)),
  );
  readonly hasFavorites = computed(() => !!this.favoriteEtfs().length || !!this.favoriteTypes().length);
  readonly menu: SideMenu = new SideMenu({
    name: 'ETFs',
    hasLoaded: () => !!this.store.catalog(),
    hasFavorites: () => this.hasFavorites(),
    filtersRows: true,
  });
  /** The filter does not change them. */
  readonly favoriteTypes = computed(() => this.store.allGroups().filter((group) => group.favorite));
  readonly selectedType = computed(() => this.store.allGroups().find((group) => group.id === this.selectedTypeId()) ?? null);
  readonly selectedEtf = computed(() => this.store.etfById().get(this.selectedId() ?? -1) ?? null);
  /** Names of the types the selected ETF is in, for its AI analysis. */
  readonly selectedTypeNames = computed(() =>
    this.store
      .allGroups()
      .filter((group) => group.etfIds.includes(this.selectedId() ?? -1))
      .map((group) => group.name),
  );

  /** The type whose other ETFs are offered: the open one when the ETF is in it, else the first that has it. */
  readonly typeOfEtf = computed((): EtfGroup | null => {
    const types = this.store.allGroups().filter((group) => group.etfIds.includes(this.selectedId() ?? -1));
    const open = this.menu.shownList() === 'favorites' ? this.openFavorite() : this.openGroup();
    return types.find(({ id }) => id === open) ?? types[0] ?? null;
  });

  readonly reorder = new RowReorder({
    canReorder: () => this.canReorder(),
    snapshot: () => this.store.catalog(),
    restore: (catalog) => this.store.catalog.set(catalog),
  });

  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');

  ngOnInit(): void {
    this.store.load();
  }

  /** Shows the type's analysis and opens its ETFs, closing the type that was open; a click on the open one closes it. */
  selectType(group: EtfGroup, event: Event): void {
    this.menu.beforeOpening(event);
    this.pickType(group.id);
    const open = this.menu.shownList() === 'favorites' ? this.openFavorite : this.openGroup;
    open.update((id) => (id === group.id ? null : group.id));
  }

  /** Shows the type's analysis without opening or closing its list. */
  pickType(id: number): void {
    this.selectedTypeId.set(id);
    this.selectedId.set(null);
    showTop(this.detail()?.nativeElement);
  }

  selectEtf(id: number): void {
    this.selectedId.set(id);
    this.selectedTypeId.set(null);
    showTop(this.detail()?.nativeElement);
  }

  /** Back to the default view. */
  showHome(): void {
    this.selectedId.set(null);
    this.selectedTypeId.set(null);
    showTop(this.detail()?.nativeElement);
  }

  etfRowsOf(group: EtfGroup): LandingRow[] {
    return this.etfsOf(group).map((etf) => ({ id: `${etf.id}`, title: etf.symbol, note: etf.name ?? undefined }));
  }

  etfsOf(group: EtfGroup | null): Etf[] {
    const etfs = this.store.etfById();
    return (group?.etfIds ?? []).flatMap((id) => etfs.get(id) ?? []);
  }

  /** The tickers kept in the type, in the saved order. */
  symbolsOf(group: EtfGroup): string[] {
    const etfs = this.store.etfById();
    return group.etfIds.map((id) => etfs.get(id)?.symbol).filter((symbol): symbol is string => !!symbol);
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** A filter opens every group it found something in. */
  isExpanded(group: EtfGroup): boolean {
    return this.menu.isFiltering() || this.openGroup() === group.id;
  }

  /** Shows the new type. */
  afterAdd(): void {
    this.menu.showList('all');
    this.dialog.set(false);
    this.notice.set('Added.');
    this.store.load();
  }

  /** An import of the shown market changed the catalog. */
  afterImport(market: EtfMarket): void {
    if (market === this.market()) {
      this.store.load();
    }
  }

  /** A type as a row the handle and the keys can move. */
  groupRow(group: EtfGroup): ReorderableRow<number> {
    return {
      key: `g${group.id}`,
      id: group.id,
      ids: () => this.store.allGroups().map((other) => other.id),
      selector: (id) => `[data-group-head="${id}"]`,
      moveTo: (place) => this.store.moveGroup(group, place),
      save: () => this.store.saveGroupOrder(group),
    };
  }

  etfRow(group: EtfGroup, etf: Etf): ReorderableRow<number> {
    return {
      key: `e${group.id}-${etf.id}`,
      id: etf.id,
      ids: () => this.store.groupNow(group.id)?.etfIds ?? [],
      selector: (id) => `[data-etf-row="${group.id}-${id}"]`,
      moveTo: (place) => this.store.moveEtf(group, etf, place),
      save: () => this.store.saveEtfOrder(group, etf),
    };
  }
}
