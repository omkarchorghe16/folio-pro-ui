import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, catchError, concatMap, map, of, switchMap } from 'rxjs';
import { Etf, EtfCatalog, EtfGroup, EtfMarket } from '../../core/etf/etf.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { EtfDialogComponent } from './etf-dialog.component';
import { EtfAnalysisComponent } from './etf-analysis.component';
import { EtfTypeAnalysisComponent } from './etf-type-analysis.component';
import { moveKey, placeForKey } from '../../shared/utils/list-order';
import { startPointerDrag } from '../../shared/utils/row-drag';
import { viewGroups } from './etf-view';

const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** The ids with one added, or removed when it is there. */
function toggled(ids: ReadonlySet<number>, id: number): ReadonlySet<number> {
  const next = new Set(ids);
  if (!next.delete(id)) {
    next.add(id);
  }
  return next;
}

/** One save waiting its turn: favorites and orders are saved one at a time, so the last move wins. */
interface QueuedSave {
  market: EtfMarket;
  request: Observable<unknown>;
  failure: string;
  /** Undoes the change shown; without it the saved catalog is loaded again. */
  undo?: () => void;
}

/**
 * ETF page: the ETFs of the US or India grouped by type (S&P 500, Nifty 50, Gold…), laid out like the
 * Sectors page. Groups, ETFs, order and favorites are saved by folio-portfolio-api. Styles: src/styles.
 */
@Component({
  selector: 'app-etf',
  standalone: true,
  imports: [ShellComponent, EtfDialogComponent, EtfTypeAnalysisComponent, EtfAnalysisComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './etf.component.html',
})
export class EtfComponent implements OnInit {
  readonly markets: readonly { value: EtfMarket; label: string }[] = [
    { value: 'US', label: 'US' }, { value: 'India', label: 'India' },
  ];

  readonly market = signal<EtfMarket>('US');
  readonly catalog = signal<EtfCatalog | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  readonly notice = signal('');
  readonly isBusy = signal(false);
  readonly filter = signal('');
  readonly selectedId = signal<number | null>(null);
  /** The ETF type whose analysis is shown; it replaces the selected ETF. */
  readonly selectedTypeId = signal<number | null>(null);
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  /** Which favorite types are open in the list on top; separate from the main list. */
  private readonly openedFavorites = signal<ReadonlySet<number>>(new Set());
  readonly draggingKey = signal<string | null>(null);
  readonly announcement = signal('');
  /** Whether the dialog to add an ETF type is open. */
  readonly dialog = signal(false);

  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.catalog() && !this.isFiltering() && !this.isLoading());
  /** The ETF types; the page has no other groups. */
  readonly allGroups = computed(() => (this.catalog()?.categories ?? []).filter((group) => group.kind === 'TYPE'));
  private readonly etfById = computed(() => new Map((this.catalog()?.etfs ?? []).map((etf) => [etf.id, etf])));
  readonly sections = computed(() => [{
    heading: 'ETF types',
    views: viewGroups(this.allGroups(), this.etfById(), this.filter()),
  }]);
  /** The favorite types with their ETFs, for the list on top. A starred ETF stays under its own type. */
  readonly favoriteViews = computed(() => this.sections()[0].views.filter((view) => view.group.favorite));
  readonly selectedType = computed(() => this.allGroups().find((group) => group.id === this.selectedTypeId()) ?? null);
  readonly selectedEtf = computed(() => this.etfById().get(this.selectedId() ?? -1) ?? null);
  /** Names of the types the selected ETF is in, for its AI analysis. */
  readonly selectedTypeNames = computed(() => this.allGroups()
    .filter((group) => group.etfIds.includes(this.selectedId() ?? -1)).map((group) => group.name));

  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly load$ = new Subject<EtfMarket>();
  private readonly saves$ = new Subject<QueuedSave>();
  private endDrag: ((keep: boolean) => void) | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.endDrag?.(false));
    this.load$.pipe(
      // A newer market replaces a catalog that is still loading.
      switchMap((market) => this.etfCatalogService.getCatalog(market).pipe(
        map((catalog) => ({ market, catalog, failure: '' })),
        catchError((error: unknown) => of({
          market, catalog: null, failure: apiErrorMessage(error, 'The ETFs could not be loaded.'),
        })),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ catalog, failure }) => {
      this.isLoading.set(false);
      this.loadError.set(failure);
      if (catalog) {
        this.catalog.set(catalog);
      }
    });
    // One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved.
    this.saves$.pipe(
      concatMap((save) => save.request.pipe(
        map(() => ({ save, failed: false })),
        catchError((error: unknown) => {
          this.saveError.set(apiErrorMessage(error, save.failure));
          return of({ save, failed: true });
        }),
      )),
    ).subscribe(({ save, failed }) => {
      if (failed && save.market === this.market()) {
        // The list of another market is shown by now: nothing here to undo.
        if (save.undo) {
          save.undo();
        } else {
          this.load();
        }
      }
    });
    this.load();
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
  }

  selectEtf(id: number): void {
    this.selectedId.set(id);
    this.selectedTypeId.set(null);
  }

  /** The tickers kept in the type, in the saved order. */
  symbolsOf(group: EtfGroup): string[] {
    const etfs = this.etfById();
    return group.etfIds.map((id) => etfs.get(id)?.symbol).filter((symbol): symbol is string => !!symbol);
  }

  load(): void {
    this.loadError.set('');
    this.load$.next(this.market());
  }

  showMarket(market: EtfMarket): void {
    if (market === this.market()) {
      return;
    }
    this.endDrag?.(false);
    this.market.set(market);
    this.catalog.set(null);
    this.isLoading.set(true);
    this.selectedId.set(null);
    this.selectedTypeId.set(null);
    this.filter.set('');
    this.dialog.set(false);
    this.opened.set(new Set());
    this.openedFavorites.set(new Set());
    this.saveError.set('');
    this.notice.set('');
    this.announcement.set('');
    this.load();
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  label(etf: Etf): string {
    return etf.name ? `${etf.symbol} ${etf.name}` : etf.symbol;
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
    this.load();
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFavorite(etf: Etf): void {
    const isFavorite = !etf.favorite;
    this.saveError.set('');
    this.markFavorite(etf.id, isFavorite);
    this.saves$.next({
      market: this.market(),
      request: this.etfCatalogService.setFavorite(this.market(), etf.id, isFavorite),
      failure: `The favorite ${this.label(etf)} could not be saved.`,
      undo: () => this.markFavorite(etf.id, !isFavorite),
    });
  }

  toggleGroupFavorite(group: EtfGroup): void {
    const isFavorite = !group.favorite;
    this.saveError.set('');
    this.markGroupFavorite(group.id, isFavorite);
    this.saves$.next({
      market: this.market(),
      request: this.etfCatalogService.setGroupFavorite(this.market(), group.id, isFavorite),
      failure: `The favorite type ${group.name} could not be saved.`,
      undo: () => this.markGroupFavorite(group.id, !isFavorite),
    });
  }

  private markGroupFavorite(groupId: number, favorite: boolean): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog, categories: catalog.categories.map((group) => (group.id === groupId ? { ...group, favorite } : group)),
    }));
  }

  private markFavorite(etfId: number, favorite: boolean): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog, etfs: catalog.etfs.map((etf) => (etf.id === etfId ? { ...etf, favorite } : etf)),
    }));
  }

  // ---- order ---------------------------------------------------------------------------------------------

  /** The mouse, pen or finger drags a type by its handle; Escape puts it back. */
  startGroupDrag(event: PointerEvent, group: EtfGroup): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.catalog();
    this.draggingKey.set(`g${group.id}`);
    this.endDrag = startPointerDrag({
      event, id: group.id,
      ids: () => this.allGroups().map((other) => other.id),
      rowOf: (id) => this.host.nativeElement.querySelector(`[data-group-head="${id}"]`),
      moveTo: (place) => this.moveGroup(group, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => this.finishDrag(keep, before, () => this.keepGroupOrder(group)),
    });
  }

  startEtfDrag(event: PointerEvent, group: EtfGroup, etf: Etf): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.catalog();
    this.draggingKey.set(`e${group.id}-${etf.id}`);
    this.endDrag = startPointerDrag({
      event, id: etf.id,
      ids: () => this.groupNow(group.id)?.etfIds ?? [],
      rowOf: (id) => this.host.nativeElement.querySelector(`[data-etf-row="${group.id}-${id}"]`),
      moveTo: (place) => this.moveEtf(group, etf, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => this.finishDrag(keep, before, () => this.keepEtfOrder(group, etf)),
    });
  }

  moveGroupWithKey(event: KeyboardEvent, group: EtfGroup): void {
    const ids = this.allGroups().map((other) => other.id);
    const place = placeForKey(event.key, ids.indexOf(group.id), ids.length);
    if (place === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    // The keys move the row instead of scrolling the list.
    event.preventDefault();
    if (place !== ids.indexOf(group.id) && place >= 0 && place < ids.length) {
      this.moveGroup(group, place);
      this.keepGroupOrder(group);
    }
  }

  moveEtfWithKey(event: KeyboardEvent, group: EtfGroup, etf: Etf): void {
    const ids = this.groupNow(group.id)?.etfIds ?? [];
    const place = placeForKey(event.key, ids.indexOf(etf.id), ids.length);
    if (place === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    event.preventDefault();
    if (place !== ids.indexOf(etf.id) && place >= 0 && place < ids.length) {
      this.moveEtf(group, etf, place);
      this.keepEtfOrder(group, etf);
    }
  }

  private finishDrag(keep: boolean, before: EtfCatalog | null, save: () => void): void {
    this.endDrag = null;
    this.draggingKey.set(null);
    if (!keep) {
      this.catalog.set(before);
    } else if (this.catalog() !== before) {
      save();
    }
  }

  private groupNow(groupId: number): EtfGroup | undefined {
    return this.allGroups().find((group) => group.id === groupId);
  }

  private moveGroup(group: EtfGroup, place: number): void {
    this.catalog.update((catalog) => {
      if (!catalog) {
        return catalog;
      }
      const types = catalog.categories.filter((other) => other.kind === 'TYPE');
      const byId = new Map(types.map((other) => [other.id, other]));
      const reordered = moveKey(types.map((other) => other.id), group.id, place)
        .map((id, index) => ({ ...byId.get(id)!, sortOrder: index + 1 }));
      return { ...catalog, categories: [...reordered, ...catalog.categories.filter((other) => other.kind !== 'TYPE')] };
    });
  }

  private moveEtf(group: EtfGroup, etf: Etf, place: number): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog,
      categories: catalog.categories.map((other) =>
        other.id === group.id ? { ...other, etfIds: moveKey(other.etfIds, etf.id, place) } : other),
    }));
  }

  private keepGroupOrder(group: EtfGroup): void {
    const ids = this.allGroups().map((other) => other.id);
    this.announcement.set(`${group.name} moved to position ${ids.indexOf(group.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.saves$.next({
      market: this.market(),
      request: this.etfCatalogService.saveGroupOrder(this.market(), 'TYPE', ids),
      failure: 'The order of the ETF types could not be saved.',
    });
  }

  private keepEtfOrder(group: EtfGroup, etf: Etf): void {
    const ids = this.groupNow(group.id)?.etfIds ?? [];
    this.announcement.set(`${etf.symbol} moved to position ${ids.indexOf(etf.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.saves$.next({
      market: this.market(),
      request: this.etfCatalogService.saveEtfOrder(this.market(), group.id, ids),
      failure: `The order of the ETFs in ${group.name} could not be saved.`,
    });
  }

  // ---- CSV -----------------------------------------------------------------------------------------------

  exportCsv(): void {
    const market = this.market();
    this.isBusy.set(true);
    this.notice.set('');
    this.etfCatalogService.exportCsv(market).subscribe({
      next: (blob) => {
        this.isBusy.set(false);
        this.download(blob, this.etfCatalogService.exportFileName(market));
        this.notice.set(`Exported the ${market === 'India' ? 'India' : 'US'} ETFs as CSV.`);
      },
      error: (error: unknown) => {
        this.isBusy.set(false);
        this.notice.set(apiErrorMessage(error, 'Exporting the CSV failed.'));
      },
    });
  }

  importCsv(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      this.notice.set('CSV files must be 5 MB or smaller.');
      input.value = '';
      return;
    }
    const market = this.market();
    this.isBusy.set(true);
    this.notice.set(`Importing ${file.name}…`);
    this.etfCatalogService.importCsv(market, file).subscribe({
      next: (result) => {
        this.isBusy.set(false);
        input.value = '';
        const skipped = result.rowsSkipped ? ` ${result.rowsSkipped} ${result.rowsSkipped === 1 ? 'entry was' : 'entries were'} skipped.` : '';
        this.notice.set(`Imported: ${result.categoriesAdded} new ETF types, ${result.etfsAdded} new ETFs, `
          + `${result.membershipsAdded} ETFs placed in types.${skipped}`);
        if (market === this.market()) {
          this.load();
        }
      },
      error: (error: unknown) => {
        this.isBusy.set(false);
        input.value = '';
        this.notice.set(error instanceof HttpErrorResponse && error.status === 0
          ? 'Could not reach the portfolio service (port 8081) to import the CSV.'
          : apiErrorMessage(error, 'Importing the CSV failed.'));
      },
    });
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
