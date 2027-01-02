import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Etf, EtfGroup, EtfMarket } from '../../core/etf/etf.models';
import { FavoriteBarComponent } from '../../shared/components/favorite-bar/favorite-bar.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ReorderableRow, RowReorder } from '../../shared/state/row-reorder';
import { moveKey } from '../../shared/utils/list-order';
import { toggled } from '../../shared/utils/sets';
import { showTop } from '../../shared/utils/show-top';
import { EtfAnalysisComponent } from './etf-analysis.component';
import { EtfCatalogStore } from './etf-catalog-store';
import { EtfCsvActionsComponent } from './etf-csv-actions.component';
import { EtfDialogComponent } from './etf-dialog.component';
import { EtfTypeAnalysisComponent } from './etf-type-analysis.component';
import { matchesEtf, viewGroups } from './etf-view';

/**
 * ETF page: the ETFs of the US or India grouped by type (S&P 500, Nifty 50, Gold…), laid out like the
 * Sectors page. Groups, ETFs, order and favorites are saved by folio-portfolio-api. Styles: src/styles.
 */
@Component({
  selector: 'app-etf',
  standalone: true,
  imports: [
    ShellComponent,
    FavoriteBarComponent,
    EtfDialogComponent,
    EtfTypeAnalysisComponent,
    EtfAnalysisComponent,
    EtfCsvActionsComponent,
  ],
  providers: [EtfCatalogStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './etf.component.html',
})
export class EtfComponent implements OnInit {
  /** Only admins add ETF types and import CSV files; everyone else can export, favorite, reorder and read. */
  readonly isAdmin = inject(AuthService).isAdmin;

  readonly store = inject(EtfCatalogStore);
  readonly market = this.store.market;
  readonly notice = signal('');
  readonly filter = signal('');
  readonly selectedId = signal<number | null>(null);
  /** The ETF type whose analysis is shown; it replaces the selected ETF. */
  readonly selectedTypeId = signal<number | null>(null);
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  /** Which favorite types are open in the list on top; separate from the main list. */
  private readonly openedFavorites = signal<ReadonlySet<number>>(new Set());
  /** Whether the dialog to add an ETF type is open. */
  readonly dialog = signal(false);

  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.store.catalog() && !this.isFiltering() && !this.store.isLoading());
  /** Every type that matches the filter, with its ETFs. */
  private readonly matchingViews = computed(() => viewGroups(this.store.allGroups(), this.store.etfById(), this.filter()));
  /** The types that are not favorites; a favorite type is listed once, under Favorite ETF types, and not again here. */
  readonly sections = computed(() => [{ heading: 'ETF types', views: this.matchingViews().filter((view) => !view.group.favorite) }]);
  /** The favorite types with their ETFs, for the list on top. A starred ETF stays under its own type. */
  readonly favoriteViews = computed(() => this.matchingViews().filter((view) => view.group.favorite));
  /** The starred ETFs, each once, by ticker. They also stay under their own types. */
  readonly favoriteEtfs = computed(() =>
    (this.store.catalog()?.etfs ?? [])
      .filter((etf) => etf.favorite && matchesEtf(etf, this.filter()))
      .sort((first, second) => first.symbol.localeCompare(second.symbol)),
  );
  /** The buttons above the list; the filter does not change them. */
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

  readonly reorder = new RowReorder({
    canReorder: () => this.canReorder(),
    snapshot: () => this.store.catalog(),
    restore: (catalog) => this.store.catalog.set(catalog),
  });

  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    this.store.load();
  }

  /** Opens or closes the type and shows its analysis. */
  selectType(group: EtfGroup): void {
    this.pickType(group);
    this.toggleGroup(group.id);
  }

  /** Shows the type's analysis without opening or closing its list. */
  pickType(group: EtfGroup): void {
    this.selectedTypeId.set(group.id);
    this.selectedId.set(null);
    showTop(this.detail()?.nativeElement);
  }

  selectEtf(id: number): void {
    this.selectedId.set(id);
    this.selectedTypeId.set(null);
    showTop(this.detail()?.nativeElement);
  }

  /** A button above the list: shows the type and opens it among the favorites on the left, which it never closes. */
  showFavoriteType(id: number): void {
    const group = this.store.groupNow(id);
    if (!group) {
      return;
    }
    this.filter.set('');
    this.pickType(group);
    this.openedFavorites.update((ids) => (ids.has(group.id) ? ids : toggled(ids, group.id)));
    afterNextRender(
      () => this.host.nativeElement.querySelector(`[data-type-star="f-${group.id}"]`)?.scrollIntoView?.({ block: 'nearest' }),
      { injector: this.injector },
    );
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
    return this.isFiltering() || this.opened().has(group.id);
  }

  toggleGroup(groupId: number): void {
    this.opened.update((ids) => toggled(ids, groupId));
  }

  /** Opens or closes a favorite type in the list on top and shows its analysis. */
  selectFavoriteType(group: EtfGroup): void {
    this.pickType(group);
    this.openedFavorites.update((ids) => toggled(ids, group.id));
  }

  isFavoriteExpanded(group: EtfGroup): boolean {
    return this.isFiltering() || this.openedFavorites().has(group.id);
  }

  /** Shows the new type. */
  afterAdd(): void {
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

  /** The types the main list shows, in order. */
  private listedGroupIds(): number[] {
    return this.store
      .allGroups()
      .filter((group) => !group.favorite)
      .map((group) => group.id);
  }

  /** A type as a row the handle and the keys can move. */
  groupRow(group: EtfGroup): ReorderableRow<number> {
    return {
      key: `g${group.id}`,
      id: group.id,
      ids: () => this.listedGroupIds(),
      selector: (id) => `[data-group-head="${id}"]`,
      // The list shows only the types that are not favorites; the favorites keep their places among the others.
      moveTo: (place) => this.store.arrangeGroups(moveKey(this.listedGroupIds(), group.id, place)),
      save: () => this.store.saveGroupOrder(group, this.listedGroupIds()),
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
