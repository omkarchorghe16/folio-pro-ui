import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, concatMap, forkJoin, map, of, switchMap } from 'rxjs';
import { IpoListing, IpoMarket } from '../../core/models/ipo.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { IpoPreferencesService } from '../../core/services/ipo-preferences.service';
import { IpoService } from '../../core/services/ipo.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { moveWithinGroup } from '../sectors/sector-order';
import { IpoDetailComponent } from './ipo-detail.component';
import {
  IPO_STATUS_TABS, filterIpos, formatDay, formatOfferSize, formatPriceRange, ipoErrorMessage, orderIpos, sortIpos,
} from './ipo-view';

const DRAG_SCROLL_EDGE_PIXELS = 36;
const DRAG_SCROLL_STEP_PIXELS = 12;

type IssueFilter = 'all' | 'regular' | 'sme';

/** The IPOs of one market by status, as the Sectors page lists sectors: the list on the left, the picked IPO beside it. */
interface Loaded {
  byStatus: Record<string, IpoListing[]>;
  /** Statuses whose list could not be loaded, with the reason. */
  failures: string[];
}

/** IPO page: US calendar (Finnhub) and India lists (Upstox) from folio-market-feed-svc. Styles: styles.scss. */
@Component({
  selector: 'app-ipo',
  standalone: true,
  imports: [ShellComponent, IpoDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell sectors-page ipo-page">
        <div class="page-header">
          <div><h1>IPO Screen</h1><p>Upcoming, open and recently listed IPOs in the US and India.</p></div>
          <div role="group" aria-label="Market">
            @for (option of markets; track option.value) {
              <button type="button" class="research-button" [attr.aria-pressed]="option.value === market()"
                (click)="showMarket(option.value)">{{ option.label }}</button>
            }
          </div>
        </div>
        <div class="sectors-layout">
          <nav class="card sector-list" aria-label="IPOs">
            <div role="tablist" class="ipo-tabs" [attr.aria-label]="market() + ' IPO status'">
              @for (tab of tabs(); track tab.status) {
                <button type="button" role="tab" class="ipo-tab" [attr.aria-selected]="tab.status === status()"
                  (click)="status.set(tab.status)">{{ tab.label }}
                  <span class="ipo-count">{{ countOf(tab.status) }}</span></button>
              }
            </div>
            <p class="research-note">{{ activeTab().hint }}</p>
            <input type="search" aria-label="Filter IPOs" placeholder="Filter by name, symbol or industry"
              [value]="filter()" (input)="updateFilter($event)">
            @if (market() === 'India') {
              <div role="group" aria-label="Issue type" class="ipo-issue-types">
                @for (option of issueTypes; track option.value) {
                  <button type="button" class="research-button" [attr.aria-pressed]="issueFilter() === option.value"
                    (click)="issueFilter.set(option.value)">{{ option.label }}</button>
                }
              </div>
            }
            <div role="status">
              @if (isLoading()) { <p class="research-note">Loading IPOs…</p> }
              @else if (!failures().length && !shown().length) { <p class="research-note">No IPO here.</p> }
            </div>
            @if (failures().length) {
              <p class="research-error" role="alert">{{ failures()[0] }}
                <button type="button" class="research-button" (click)="load()">Try again</button></p>
            }
            @if (favoritesError()) {
              <p class="research-error" role="alert">{{ favoritesError() }}
                @if (!favoriteIds()) {
                  <button type="button" class="research-button" (click)="loadFavorites()">Try again</button>
                }</p>
            }
            @if (customOrder()?.length) {
              <button type="button" class="research-button" (click)="resetOrder()">Reset to date order</button>
            }
            <p id="ipo-reorder-help" class="visually-hidden">Drag, or press the up and down arrow keys, Home or End, to
              move an IPO within its group.</p>
            <p class="visually-hidden" aria-live="polite">{{ announcement() }}</p>
            @if (isFiltering()) { <p class="research-note">Clear the filter to rearrange IPOs.</p> }
            @if (orderError()) {
              <p class="research-error" role="alert">{{ orderError() }}
                <button type="button" class="research-button" (click)="retryOrder()">Try again</button></p>
            }
            <ul>
              @for (ipo of shown(); track ipo.id; let index = $index) {
                @if (shownFavoriteCount() && (index === 0 || index === shownFavoriteCount())) {
                  <li class="list-heading">{{ index === 0 ? 'Favorites' : 'Other IPOs' }}</li>
                }
                <li class="sector-row" [attr.data-row-id]="ipo.id" [class.dragging]="ipo.id === draggingId()">
                  <button type="button" class="drag-handle" [attr.data-move-id]="ipo.id"
                    [attr.aria-label]="'Move ' + ipo.name" aria-describedby="ipo-reorder-help" [disabled]="!canReorder()"
                    (pointerdown)="startDrag($event, ipo)" (keydown)="moveWithKey($event, ipo)">⠿</button>
                  <button type="button" class="favorite-star" [attr.data-ipo-id]="ipo.id"
                    [attr.aria-label]="'Favorite ' + ipo.name" [attr.aria-pressed]="isFavorite(ipo.id)"
                    [disabled]="!favoriteIds() || savingIds().has(ipo.id)" (click)="toggleFavorite(ipo)">
                    {{ isFavorite(ipo.id) ? '★' : '☆' }}</button>
                  <button type="button" class="sector-pick ipo-pick" (click)="selected.set(ipo)"
                    [attr.aria-current]="ipo.id === selected()?.id ? 'true' : null">
                    <span class="sector-name">{{ ipo.name }}</span>
                    <span class="ipo-line">{{ lineOf(ipo) }}</span>
                  </button>
                </li>
              }
            </ul>
          </nav>
          <div class="sector-detail">
            @if (selected(); as ipo) {
              <app-ipo-detail [listing]="ipo" />
            } @else {
              <div class="card research-card">
                <p class="research-note">Pick an IPO to see its price range, size, timeline and links to its documents.
                  {{ market() === 'US'
                    ? 'The US calendar comes from Finnhub.' : 'The India lists come from Upstox.' }}</p>
              </div>
            }
          </div>
        </div>
      </div>
    </app-shell>
  `,
})
export class IpoComponent implements OnInit {
  readonly markets: readonly { value: IpoMarket; label: string }[] = [
    { value: 'US', label: 'US' }, { value: 'India', label: 'India' },
  ];
  readonly issueTypes: readonly { value: IssueFilter; label: string }[] = [
    { value: 'all', label: 'All' }, { value: 'regular', label: 'Mainboard' }, { value: 'sme', label: 'SME' },
  ];

  readonly market = signal<IpoMarket>('US');
  readonly status = signal('expected');
  readonly filter = signal('');
  readonly issueFilter = signal<IssueFilter>('all');
  readonly selected = signal<IpoListing | null>(null);
  readonly isLoading = signal(true);
  readonly byStatus = signal<Record<string, IpoListing[]>>({});
  readonly failures = signal<string[]>([]);

  readonly tabs = computed(() => IPO_STATUS_TABS[this.market()]);
  readonly activeTab = computed(() => this.tabs().find((tab) => tab.status === this.status()) ?? this.tabs()[0]);
  /** The picked status's IPOs after the filters, in the order that suits the status. */
  private readonly matching = computed(() => {
    const rows = (this.byStatus()[this.status()] ?? [])
      .filter((ipo) => this.issueFilter() === 'all' || ipo.issueType === this.issueFilter());
    return sortIpos(filterIpos(rows, this.filter()), this.status());
  });
  /** The user's favorites of the shown market; null until loaded. */
  readonly favoriteIds = signal<ReadonlySet<string> | null>(null);
  readonly savingIds = signal<ReadonlySet<string>>(new Set());
  readonly favoritesError = signal('');
  /** The ids in the order the user arranged, empty for the date order; null until the saved order is loaded. */
  readonly customOrder = signal<string[] | null>(null);
  readonly draggingId = signal<string | null>(null);
  readonly announcement = signal('');
  readonly orderError = signal('');
  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving before the saved order is loaded would overwrite it, and a status that failed to load would lose its places. */
  readonly canReorder = computed(() =>
    !!this.customOrder() && !this.isFiltering() && !this.isLoading() && !this.failures().length);
  /** Favorites first; each group is in the user's order, else by date. */
  readonly shown = computed(() => {
    const ordered = orderIpos(this.matching(), this.customOrder() ?? []);
    return [
      ...ordered.filter((ipo) => this.isFavorite(ipo.id)),
      ...ordered.filter((ipo) => !this.isFavorite(ipo.id)),
    ];
  });
  readonly shownFavoriteCount = computed(() => this.matching().filter((ipo) => this.isFavorite(ipo.id)).length);
  /** Every loaded IPO of the market: the order saved is of all of them, not only of the status shown. */
  private readonly allIpos = computed(() =>
    Object.entries(this.byStatus()).flatMap(([status, rows]) => sortIpos(rows, status)));

  private readonly ipoService = inject(IpoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<IpoMarket>();
  private readonly ipoPreferencesService = inject(IpoPreferencesService);
  private readonly favorites$ = new Subject<IpoMarket>();
  private readonly order$ = new Subject<IpoMarket>();
  private readonly orderSaves$ = new Subject<{ market: IpoMarket; ipoIds: string[] }>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  /** Ends a drag that is under way, keeping the order shown or not. */
  private endDrag: ((keep: boolean) => void) | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.endDrag?.(false));
    this.favorites$.pipe(
      switchMap((market) => this.ipoPreferencesService.listFavoriteIds(market).pipe(
        catchError((error: unknown) => {
          this.favoritesError.set(apiErrorMessage(error, 'Favorites could not be loaded.'));
          return of(null);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((ipoIds) => this.favoriteIds.set(ipoIds && new Set(ipoIds)));
    this.order$.pipe(
      switchMap((market) => this.ipoPreferencesService.getOrder(market).pipe(
        catchError((error: unknown) => {
          this.orderError.set(apiErrorMessage(error, 'Your IPO order could not be loaded.'));
          return of(null);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((ipoIds) => this.customOrder.set(ipoIds));
    // One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved.
    this.orderSaves$.pipe(
      concatMap(({ market, ipoIds }) => this.ipoPreferencesService.saveOrder(market, ipoIds).pipe(
        map(() => ({ market, failure: '' })),
        catchError((error: unknown) =>
          of({ market, failure: apiErrorMessage(error, 'The IPO order could not be saved.') })),
      )),
    ).subscribe(({ market, failure }) => {
      if (market === this.market()) {
        this.orderError.set(failure);
      }
    });
    this.load$.pipe(
      // A newer market replaces lists that are still loading.
      switchMap((market) => this.fetch(market)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((loaded) => {
      this.byStatus.set(loaded.byStatus);
      this.failures.set(loaded.failures);
      this.isLoading.set(false);
      this.showFirstTabWithIpos();
    });
    this.load();
    this.loadFavorites();
    this.loadOrder();
  }

  load(): void {
    this.isLoading.set(true);
    this.failures.set([]);
    this.load$.next(this.market());
  }

  showMarket(market: IpoMarket): void {
    if (market === this.market()) {
      return;
    }
    this.endDrag?.(false);
    this.market.set(market);
    this.announcement.set('');
    this.status.set(IPO_STATUS_TABS[market][0].status);
    this.selected.set(null);
    this.filter.set('');
    this.issueFilter.set('all');
    this.byStatus.set({});
    this.load();
    this.loadFavorites();
    this.loadOrder();
  }

  updateFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  countOf(status: string): number {
    return this.byStatus()[status]?.length ?? 0;
  }

  /** The line under a name in the list: the timing, then the price range. */
  lineOf(ipo: IpoListing): string {
    const when = ipo.date ? formatDay(ipo.date) : 'No date';
    const price = formatPriceRange(ipo);
    const size = formatOfferSize(ipo.offerSize, ipo.currency);
    return [when, price !== '—' ? price : null, size !== '—' ? size : null].filter(Boolean).join(' · ');
  }

  loadFavorites(): void {
    this.favoritesError.set('');
    this.favoriteIds.set(null);
    this.savingIds.set(new Set());
    this.favorites$.next(this.market());
  }

  isFavorite(ipoId: string): boolean {
    return !!this.favoriteIds()?.has(ipoId);
  }

  /** Moves the IPO at once and moves it back if saving fails. */
  toggleFavorite(ipo: IpoListing): void {
    const market = this.market();
    const isFavorite = !this.isFavorite(ipo.id);
    this.favoritesError.set('');
    this.markFavorite(ipo.id, isFavorite);
    this.savingIds.update((ids) => withId(ids, ipo.id, true));
    this.keepFocus(`[data-ipo-id="${ipo.id}"]`);
    this.ipoPreferencesService.setFavorite(market, ipo.id, isFavorite).subscribe({
      next: () => this.finishSaving(ipo.id),
      error: (error: unknown) => {
        // The list of another market is shown by now: nothing here to move back.
        if (market === this.market()) {
          this.markFavorite(ipo.id, !isFavorite);
          this.finishSaving(ipo.id);
          this.favoritesError.set(apiErrorMessage(error, `The favorite ${ipo.name} could not be saved.`));
        }
      },
    });
  }

  /** The mouse, pen or finger drags an IPO by its handle; Escape puts it back. */
  startDrag(event: PointerEvent, ipo: IpoListing): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.customOrder();
    const move = (moved: PointerEvent) => this.dragTo(ipo.id, moved.clientY);
    const drop = () => this.endDrag?.(true);
    const cancel = () => this.endDrag?.(false);
    const escape = (key: KeyboardEvent) => {
      if (key.key === 'Escape') {
        cancel();
      }
    };
    // On the window, so the drag goes on while the row moves under the pointer.
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', drop);
    globalThis.addEventListener('pointercancel', cancel);
    globalThis.addEventListener('keydown', escape);
    this.draggingId.set(ipo.id);
    this.endDrag = (keep) => {
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', drop);
      globalThis.removeEventListener('pointercancel', cancel);
      globalThis.removeEventListener('keydown', escape);
      this.endDrag = null;
      this.draggingId.set(null);
      if (!keep) {
        this.customOrder.set(before);
      } else if (this.customOrder() !== before) {
        this.keepOrder(ipo);
      }
    };
  }

  moveWithKey(event: KeyboardEvent, ipo: IpoListing): void {
    const group = this.groupOf(ipo.id);
    const place = group.findIndex((member) => member.id === ipo.id);
    const target = { ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: group.length - 1 }[event.key];
    if (target === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    // The keys move the IPO instead of scrolling the list.
    event.preventDefault();
    if (target !== place && target >= 0 && target < group.length) {
      this.moveIpo(ipo.id, target);
      this.keepOrder(ipo);
      this.keepFocus(`[data-move-id="${ipo.id}"]`);
    }
  }

  resetOrder(): void {
    this.customOrder.set([]);
    this.saveOrder();
    this.announcement.set('IPOs are listed by date again.');
  }

  /** Saves the order shown again, or loads the saved one if that is what failed. */
  retryOrder(): void {
    if (this.customOrder()) {
      this.saveOrder();
    } else {
      this.loadOrder();
    }
  }

  private loadOrder(): void {
    this.orderError.set('');
    this.customOrder.set(null);
    this.order$.next(this.market());
  }

  private saveOrder(): void {
    this.orderError.set('');
    this.orderSaves$.next({ market: this.market(), ipoIds: this.customOrder() ?? [] });
  }

  /** Puts the dragged IPO before the first row of its group whose middle is below the pointer. */
  private dragTo(ipoId: string, pointerY: number): void {
    const others = this.groupOf(ipoId).filter((ipo) => ipo.id !== ipoId);
    const place = others.filter((ipo) => {
      const box = this.host.nativeElement.querySelector(`[data-row-id="${ipo.id}"]`)?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== this.groupOf(ipoId).findIndex((ipo) => ipo.id === ipoId)) {
      this.moveIpo(ipoId, place);
    }
    this.scrollListNear(pointerY);
  }

  /** The shown IPOs that share the IPO's group: the favorites, or the others. */
  private groupOf(ipoId: string): IpoListing[] {
    return this.shown().filter((ipo) => this.isFavorite(ipo.id) === this.isFavorite(ipoId));
  }

  private moveIpo(ipoId: string, place: number): void {
    const order = orderIpos(this.allIpos(), this.customOrder() ?? []).map((ipo) => ipo.id);
    const group = new Set(this.groupOf(ipoId).map((ipo) => ipo.id));
    this.customOrder.set(moveWithinGroup(order, group, ipoId, place));
  }

  private keepOrder(ipo: IpoListing): void {
    const group = this.groupOf(ipo.id);
    const place = group.findIndex((member) => member.id === ipo.id) + 1;
    this.announcement.set(`${ipo.name} moved to position ${place} of ${group.length}.`);
    this.saveOrder();
  }

  /** Scrolls the list while the pointer is near its top or bottom edge. */
  private scrollListNear(pointerY: number): void {
    const list = this.host.nativeElement.querySelector<HTMLElement>('.sector-list');
    const box = list?.getBoundingClientRect();
    if (!list || !box?.height) {
      return;
    }
    if (pointerY < box.top + DRAG_SCROLL_EDGE_PIXELS) {
      list.scrollTop -= DRAG_SCROLL_STEP_PIXELS;
    } else if (pointerY > box.bottom - DRAG_SCROLL_EDGE_PIXELS) {
      list.scrollTop += DRAG_SCROLL_STEP_PIXELS;
    }
  }

  private markFavorite(ipoId: string, isFavorite: boolean): void {
    this.favoriteIds.update((ids) => ids && withId(ids, ipoId, isFavorite));
  }

  private finishSaving(ipoId: string): void {
    this.savingIds.update((ids) => withId(ids, ipoId, false));
    this.keepFocus(`[data-ipo-id="${ipoId}"]`);
  }

  /** Moving a row, or disabling its star while saving, takes the keyboard focus away. */
  private keepFocus(selector: string): void {
    afterNextRender(() => {
      const active = document.activeElement;
      if (!active || active === document.body) {
        this.host.nativeElement.querySelector<HTMLButtonElement>(selector)?.focus();
      }
    }, { injector: this.injector });
  }

  /** Opens on the first status that has IPOs, so the page is not empty when the first tab is. */
  private showFirstTabWithIpos(): void {
    const tabs = this.tabs();
    if (!this.countOf(this.status())) {
      const first = tabs.find((tab) => this.countOf(tab.status));
      if (first) {
        this.status.set(first.status);
      }
    }
  }

  private fetch(market: IpoMarket) {
    if (market === 'US') {
      return this.ipoService.listUsIpos().pipe(
        map((rows): Loaded => ({
          byStatus: Object.fromEntries(IPO_STATUS_TABS.US.map((tab) =>
            [tab.status, rows.filter((ipo) => ipo.status === tab.status)])),
          failures: [],
        })),
        catchError((error: unknown) => of<Loaded>({
          byStatus: {}, failures: [ipoErrorMessage(error, 'The US IPOs could not be loaded.')],
        })),
      );
    }
    const requests = IPO_STATUS_TABS.India.map((tab) => this.ipoService.listIndiaIpos(tab.status).pipe(
      map((rows) => ({ status: tab.status, rows, failure: '' })),
      catchError((error: unknown) => of({
        status: tab.status, rows: [] as IpoListing[],
        failure: ipoErrorMessage(error, `The ${tab.label.toLowerCase()} IPOs could not be loaded.`),
      })),
    ));
    return forkJoin(requests).pipe(map((results): Loaded => ({
      byStatus: Object.fromEntries(results.map((result) => [result.status, result.rows])),
      failures: results.map((result) => result.failure).filter(Boolean),
    })));
  }
}

function withId(ids: ReadonlySet<string>, id: string, isIncluded: boolean): Set<string> {
  const next = new Set(ids);
  if (isIncluded) {
    next.add(id);
  } else {
    next.delete(id);
  }
  return next;
}
