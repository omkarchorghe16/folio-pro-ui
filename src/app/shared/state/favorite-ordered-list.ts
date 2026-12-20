import { DestroyRef, ElementRef, Injector, Signal, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concatMap, map, of, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';
import { placeForKey, reorderWithin } from '../utils/list-order';
import { startPointerDrag } from '../utils/row-drag';
import { withMember } from '../utils/sets';

/** What a page tells the list about its items and where their favorites and order are saved. */
export interface FavoriteOrderedListOptions<Id extends string | number, Market, Item extends { id: Id; name: string }> {
  /** The shown market. */
  market: () => Market;
  /** The items left after the page's filters, in their default order. */
  matching: () => readonly Item[];
  /** Every item of the market: the order saved is of all of them, not only of those shown. */
  all: () => readonly Item[];
  /** The items in the order of the saved ids. */
  arrange: (items: readonly Item[], ids: readonly Id[]) => Item[];
  /** The saved order with one item moved within its group. */
  moveWithinGroup: (order: readonly Id[], group: ReadonlySet<Id>, id: Id, place: number) => Id[];
  /** Whether the page allows moving now, beyond the saved order being loaded. */
  canReorder: () => boolean;
  loadFavoriteIds: (market: Market) => Observable<readonly Id[]>;
  saveFavorite: (market: Market, id: Id, isFavorite: boolean) => Observable<unknown>;
  loadOrder: (market: Market) => Observable<readonly Id[]>;
  saveOrder: (market: Market, ids: Id[]) => Observable<unknown>;
  /** The star button's data attribute, such as data-sector-id, used to give it the focus back. */
  starAttribute: string;
  orderLoadFailure: string;
  orderSaveFailure: string;
  /** Read out after the default order is restored. */
  resetAnnouncement: string;
}

/**
 * A list with favorites on top, in an order the user can drag or move with the keys. Both are saved per user and
 * market. Create it in a component's field initializer: it uses the component's injector.
 */
export class FavoriteOrderedList<Id extends string | number, Market, Item extends { id: Id; name: string }> {
  /** The user's favorites of the shown market; null until loaded. */
  readonly favoriteIds = signal<ReadonlySet<Id> | null>(null);
  readonly savingIds = signal<ReadonlySet<Id>>(new Set<Id>());
  readonly favoritesError = signal('');
  /** The ids in the order the user arranged, empty for the default order; null until the saved order is loaded. */
  readonly customOrder = signal<Id[] | null>(null);
  readonly draggingId = signal<Id | null>(null);
  readonly announcement = signal('');
  readonly orderError = signal('');
  /** Moving before the saved order is loaded would overwrite it. */
  readonly canReorder: Signal<boolean>;
  /** Favorites first; each group is in the user's order. */
  readonly shown: Signal<Item[]>;
  readonly shownFavoriteCount: Signal<number>;
  /** Every favorite in the user's order, whatever the page's filters show. */
  readonly favorites: Signal<Item[]>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);
  private readonly favorites$ = new Subject<Market>();
  private readonly order$ = new Subject<Market>();
  private readonly orderSaves$ = new Subject<{ market: Market; ids: Id[] }>();
  /** Ends a drag that is under way, keeping the order shown or not. */
  private endDrag: ((keep: boolean) => void) | null = null;

  constructor(private readonly options: FavoriteOrderedListOptions<Id, Market, Item>) {
    this.canReorder = computed(() => !!this.customOrder() && options.canReorder());
    this.shown = computed(() => {
      const ordered = options.arrange(options.matching(), this.customOrder() ?? []);
      return [...ordered.filter((item) => this.isFavorite(item.id)), ...ordered.filter((item) => !this.isFavorite(item.id))];
    });
    this.shownFavoriteCount = computed(() => options.matching().filter((item) => this.isFavorite(item.id)).length);
    this.favorites = computed(() => options.arrange(options.all(), this.customOrder() ?? []).filter((item) => this.isFavorite(item.id)));
    this.destroyRef.onDestroy(() => this.cancelDrag());
    this.watchLoads();
    this.watchOrderSaves();
  }

  /** Loads the favorites and the order of the shown market. */
  load(): void {
    this.loadFavorites();
    this.loadOrder();
  }

  loadFavorites(): void {
    this.favoritesError.set('');
    this.favoriteIds.set(null);
    this.savingIds.set(new Set<Id>());
    this.favorites$.next(this.options.market());
  }

  /** Before the page switches market: drops a drag and what was announced. */
  leaveMarket(): void {
    this.cancelDrag();
    this.announcement.set('');
  }

  isFavorite(id: Id): boolean {
    return !!this.favoriteIds()?.has(id);
  }

  /** Moves the item at once and moves it back if saving fails. */
  toggleFavorite(item: Item): void {
    const market = this.options.market();
    const isFavorite = !this.isFavorite(item.id);
    this.favoritesError.set('');
    this.markFavorite(item.id, isFavorite);
    this.savingIds.update((ids) => withMember(ids, item.id, true));
    this.keepFocus(`[${this.options.starAttribute}="${item.id}"]`);
    this.options.saveFavorite(market, item.id, isFavorite).subscribe({
      next: () => this.finishSaving(item.id),
      error: (error: unknown) => {
        // The list of another market is shown by now: nothing here to move back.
        if (market === this.options.market()) {
          this.markFavorite(item.id, !isFavorite);
          this.finishSaving(item.id);
          this.favoritesError.set(apiErrorMessage(error, `The favorite ${item.name} could not be saved.`));
        }
      },
    });
  }

  /** The mouse, pen or finger drags an item by its handle within its group; Escape puts it back. */
  startDrag(event: PointerEvent, item: Item): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.customOrder();
    this.draggingId.set(item.id);
    this.endDrag = startPointerDrag<Id>({
      event,
      id: item.id,
      ids: () => this.groupOf(item.id).map((member) => member.id),
      rowOf: (id) => this.host.nativeElement.querySelector(`[data-row-id="${id}"]`),
      moveTo: (place) => this.move(item.id, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => {
        this.endDrag = null;
        this.draggingId.set(null);
        if (!keep) {
          this.customOrder.set(before);
        } else if (this.customOrder() !== before) {
          this.keepOrder(item);
        }
      },
    });
  }

  moveWithKey(event: KeyboardEvent, item: Item): void {
    const group = this.groupOf(item.id);
    const place = group.findIndex((member) => member.id === item.id);
    const target = placeForKey(event.key, place, group.length);
    if (target === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    // The keys move the item instead of scrolling the list.
    event.preventDefault();
    if (target !== place && target >= 0 && target < group.length) {
      this.move(item.id, target);
      this.keepOrder(item);
      this.keepFocus(`[data-move-id="${item.id}"]`);
    }
  }

  /** Shows the favorites in this order; the other items keep their places. Save it with saveShownOrder. */
  arrangeFavorites(ids: readonly Id[]): void {
    if (!this.customOrder()) {
      return;
    }
    const order = this.options.arrange(this.options.all(), this.customOrder() ?? []).map((item) => item.id);
    this.customOrder.set(reorderWithin(order, ids));
  }

  saveShownOrder(): void {
    if (this.customOrder()) {
      this.saveOrder();
    }
  }

  resetOrder(): void {
    this.customOrder.set([]);
    this.saveOrder();
    this.announcement.set(this.options.resetAnnouncement);
  }

  /** Saves the order shown again, or loads the saved one if that is what failed. */
  retryOrder(): void {
    if (this.customOrder()) {
      this.saveOrder();
    } else {
      this.loadOrder();
    }
  }

  private watchLoads(): void {
    this.favorites$
      .pipe(
        switchMap((market) =>
          this.options.loadFavoriteIds(market).pipe(
            catchError((error: unknown) => {
              this.favoritesError.set(apiErrorMessage(error, 'Favorites could not be loaded.'));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((ids) => this.favoriteIds.set(ids && new Set(ids)));
    this.order$
      .pipe(
        switchMap((market) =>
          this.options.loadOrder(market).pipe(
            catchError((error: unknown) => {
              this.orderError.set(apiErrorMessage(error, this.options.orderLoadFailure));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((ids) => this.customOrder.set(ids && [...ids]));
  }

  /** One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved. */
  private watchOrderSaves(): void {
    this.orderSaves$
      .pipe(
        concatMap(({ market, ids }) =>
          this.options.saveOrder(market, ids).pipe(
            map(() => ({ market, failure: '' })),
            catchError((error: unknown) => of({ market, failure: apiErrorMessage(error, this.options.orderSaveFailure) })),
          ),
        ),
      )
      .subscribe(({ market, failure }) => {
        if (market === this.options.market()) {
          this.orderError.set(failure);
        }
      });
  }

  private loadOrder(): void {
    this.orderError.set('');
    this.customOrder.set(null);
    this.order$.next(this.options.market());
  }

  private saveOrder(): void {
    this.orderError.set('');
    this.orderSaves$.next({ market: this.options.market(), ids: this.customOrder() ?? [] });
  }

  private cancelDrag(): void {
    this.endDrag?.(false);
  }

  /** The shown items that share the item's group: the favorites, or the others. */
  private groupOf(id: Id): Item[] {
    return this.shown().filter((item) => this.isFavorite(item.id) === this.isFavorite(id));
  }

  private move(id: Id, place: number): void {
    const order = this.options.arrange(this.options.all(), this.customOrder() ?? []).map((item) => item.id);
    const group = new Set(this.groupOf(id).map((item) => item.id));
    this.customOrder.set(this.options.moveWithinGroup(order, group, id, place));
  }

  private keepOrder(item: Item): void {
    const group = this.groupOf(item.id);
    const place = group.findIndex((member) => member.id === item.id) + 1;
    this.announcement.set(`${item.name} moved to position ${place} of ${group.length}.`);
    this.saveOrder();
  }

  private markFavorite(id: Id, isFavorite: boolean): void {
    this.favoriteIds.update((ids) => ids && withMember(ids, id, isFavorite));
  }

  private finishSaving(id: Id): void {
    this.savingIds.update((ids) => withMember(ids, id, false));
    this.keepFocus(`[${this.options.starAttribute}="${id}"]`);
  }

  /** Moving a row, or disabling its star while saving, takes the keyboard focus away. */
  private keepFocus(selector: string): void {
    afterNextRender(
      () => {
        const active = document.activeElement;
        if (!active || active === document.body) {
          this.host.nativeElement.querySelector<HTMLButtonElement>(selector)?.focus();
        }
      },
      { injector: this.injector },
    );
  }
}
