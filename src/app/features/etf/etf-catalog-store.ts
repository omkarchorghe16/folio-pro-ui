import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { Etf, EtfCatalog, EtfGroup, EtfMarket } from '../../core/etf/etf.models';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { QueuedSave, createSaveQueue } from '../../shared/state/save-queue';
import { moveKey, reorderWithin } from '../../shared/utils/list-order';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { PreferencesService, marketOf } from '../../core/preferences/preferences.service';
import { lastMarket, rememberMarket } from '../../shared/state/market-memory';
import { ActivatedRoute } from '@angular/router';
import { RouteMarket, routeMarket } from '../../core/features/market-routes';

interface EtfSave extends QueuedSave {
  market: EtfMarket;
  /** Undoes the change shown; without it the saved catalog is loaded again. */
  undo?: () => void;
}

/** The ETF page spells the India side `India`; the route says `INDIA`. */
function etfMarketOf(market: RouteMarket | null): EtfMarket | null {
  return market === null ? null : market === 'US' ? 'US' : 'India';
}

/**
 * The ETF page's catalog of the shown market, with its favorites and order as the user changes them. Changes show at
 * once and are saved one at a time. One instance per page.
 */
@Injectable()
export class EtfCatalogStore {
  readonly market = signal<EtfMarket>(
    inject(FeatureFlagsService).pickMarket(
      'etfs',
      etfMarketOf(routeMarket(inject(ActivatedRoute))) ??
        lastMarket<EtfMarket>('etfs', marketOf(inject(PreferencesService).preferences(), 'India'), 'India'),
      ['US', 'India'],
    ),
  );
  readonly catalog = signal<EtfCatalog | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  /** Read out after a move. */
  readonly announcement = signal('');

  /** The ETF types; the page has no other groups. */
  readonly allGroups = computed(() => (this.catalog()?.categories ?? []).filter((group) => group.kind === 'TYPE'));
  readonly etfById = computed(() => new Map((this.catalog()?.etfs ?? []).map((etf) => [etf.id, etf])));

  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly load$ = new Subject<EtfMarket>();
  private readonly queueSave = createSaveQueue<EtfSave>((save, failure) => this.settle(save, failure));

  constructor() {
    this.load$
      .pipe(
        // A newer market replaces a catalog that is still loading.
        switchMap((market) =>
          this.etfCatalogService.getCatalog(market).pipe(
            map((catalog) => ({ catalog, failure: '' })),
            catchError((error: unknown) =>
              of({
                catalog: null,
                failure: apiErrorMessage(error, 'The ETFs could not be loaded.'),
              }),
            ),
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(({ catalog, failure }) => {
        this.isLoading.set(false);
        this.loadError.set(failure);
        if (catalog) {
          this.catalog.set(catalog);
        }
      });
  }

  load(): void {
    rememberMarket('etfs', this.market());
    this.loadError.set('');
    this.load$.next(this.market());
  }

  label(etf: Etf): string {
    return etf.name ? `${etf.symbol} ${etf.name}` : etf.symbol;
  }

  groupNow(groupId: number): EtfGroup | undefined {
    return this.allGroups().find((group) => group.id === groupId);
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFavorite(etf: Etf): void {
    const isFavorite = !etf.favorite;
    this.saveError.set('');
    this.markFavorite(etf.id, isFavorite);
    this.queueSave({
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
    this.queueSave({
      market: this.market(),
      request: this.etfCatalogService.setGroupFavorite(this.market(), group.id, isFavorite),
      failure: `The favorite type ${group.name} could not be saved.`,
      undo: () => this.markGroupFavorite(group.id, !isFavorite),
    });
  }

  // ---- order ---------------------------------------------------------------------------------------------

  moveGroup(group: EtfGroup, place: number): void {
    this.reorderTypes((ids) => moveKey(ids, group.id, place));
  }

  /** Shows these types in this order among the places they hold; the other types stay. Save with saveTypeOrder. */
  arrangeGroups(ids: readonly number[]): void {
    this.reorderTypes((all) => reorderWithin(all, ids));
  }

  private reorderTypes(reorder: (ids: number[]) => number[]): void {
    this.catalog.update((catalog) => {
      if (!catalog) {
        return catalog;
      }
      const types = catalog.categories.filter((other) => other.kind === 'TYPE');
      const byId = new Map(types.map((other) => [other.id, other]));
      const reordered = reorder(types.map((other) => other.id)).map((id, index) => ({ ...byId.get(id)!, sortOrder: index + 1 }));
      return { ...catalog, categories: [...reordered, ...catalog.categories.filter((other) => other.kind !== 'TYPE')] };
    });
  }

  moveEtf(group: EtfGroup, etf: Etf, place: number): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          categories: catalog.categories.map((other) =>
            other.id === group.id ? { ...other, etfIds: moveKey(other.etfIds, etf.id, place) } : other,
          ),
        },
    );
  }

  /** @param listed the types the list shows, when it leaves some out (the favorites), so the position is told within it */
  saveGroupOrder(group: EtfGroup, listed?: readonly number[]): void {
    const ids = listed ?? this.allGroups().map((other) => other.id);
    this.announcement.set(`${group.name} moved to position ${ids.indexOf(group.id) + 1} of ${ids.length}.`);
    this.saveTypeOrder();
  }

  saveTypeOrder(): void {
    this.saveError.set('');
    this.queueSave({
      market: this.market(),
      request: this.etfCatalogService.saveGroupOrder(
        this.market(),
        'TYPE',
        this.allGroups().map((type) => type.id),
      ),
      failure: 'The order of the ETF types could not be saved.',
    });
  }

  saveEtfOrder(group: EtfGroup, etf: Etf): void {
    const ids = this.groupNow(group.id)?.etfIds ?? [];
    this.announcement.set(`${etf.symbol} moved to position ${ids.indexOf(etf.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.queueSave({
      market: this.market(),
      request: this.etfCatalogService.saveEtfOrder(this.market(), group.id, ids),
      failure: `The order of the ETFs in ${group.name} could not be saved.`,
    });
  }

  private settle(save: EtfSave, failure: string): void {
    if (!failure) {
      return;
    }
    this.saveError.set(failure);
    // The list of another market is shown by now: nothing here to undo.
    if (save.market === this.market()) {
      if (save.undo) {
        save.undo();
      } else {
        this.load();
      }
    }
  }

  private markGroupFavorite(groupId: number, favorite: boolean): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          categories: catalog.categories.map((group) => (group.id === groupId ? { ...group, favorite } : group)),
        },
    );
  }

  private markFavorite(etfId: number, favorite: boolean): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          etfs: catalog.etfs.map((etf) => (etf.id === etfId ? { ...etf, favorite } : etf)),
        },
    );
  }
}
