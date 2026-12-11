import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concatMap, map, of } from 'rxjs';
import { CryptoCatalog, CryptoCoin, CryptoGroup } from '../../core/models/crypto.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { CryptoCatalogService } from '../../core/services/crypto-catalog.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { startPointerDrag } from '../etf/etf-drag';
import { moveItem, placeForKey } from '../etf/etf-view';
import { CryptoAnalysisComponent } from './crypto-analysis.component';
import { CryptoDialogComponent } from './crypto-dialog.component';
import { viewGroups } from './crypto-view';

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
  request: Observable<unknown>;
  failure: string;
  /** Undoes the change shown; without it the saved catalog is loaded again. */
  undo?: () => void;
}

/**
 * Crypto page (US only): the user's coins grouped by type (Layer 1, DeFi, Meme coins…), laid out like the ETF and
 * Sectors pages. Groups, coins, order and favorites are saved per user by folio-portfolio-api; the AI analysis of a
 * coin or a group comes from folio-market-feed-svc. Styles: the "Sectors page" block in styles.scss.
 */
@Component({
  selector: 'app-crypto',
  standalone: true,
  imports: [ShellComponent, CryptoDialogComponent, CryptoAnalysisComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell sectors-page crypto-page">
        <div class="page-header">
          <div><h1>Crypto</h1><p>Coins of the US market by type, with AI analysis.</p></div>
        </div>
        <div class="sectors-layout">
          <nav class="card sector-list" aria-label="Crypto">
            <input type="search" aria-label="Filter coins" placeholder="Filter by coin symbol, name or group"
              [value]="filter()" (input)="filter.set(textOf($event))">
            <div class="etf-actions" role="group" aria-label="Add a group or a coin">
              <button type="button" class="research-button" (click)="dialog.set('group')">Add group</button>
              <button type="button" class="research-button" [disabled]="!catalog()" (click)="dialog.set('coin')">Add coin</button>
            </div>
            <div role="status">
              @if (isLoading()) { <p class="research-note">Loading coins…</p> }
              @else if (notice()) { <p class="research-note">{{ notice() }}</p> }
            </div>
            @if (loadError()) {
              <p class="research-error" role="alert">{{ loadError() }}
                <button type="button" class="research-button" (click)="load()">Try again</button></p>
            }
            @if (saveError()) { <p class="research-error" role="alert">{{ saveError() }}</p> }
            <p id="crypto-reorder-help" class="visually-hidden">Drag, or press the up and down arrow keys, Home or End, to
              move it within its list.</p>
            <p class="visually-hidden" aria-live="polite">{{ announcement() }}</p>
            @if (isFiltering()) { <p class="research-note">Clear the filter to rearrange.</p> }

            @if (favoriteViews().length) {
              <p class="list-heading">Favorite groups</p>
              <ul>
                @for (view of favoriteViews(); track view.group.id) {
                  <li>
                    <div class="sector-row">
                      <button type="button" class="favorite-star" [attr.data-group-star]="'f-' + view.group.id"
                        [attr.aria-label]="'Favorite group ' + view.group.name" aria-pressed="true"
                        (click)="toggleGroupFavorite(view.group)">★</button>
                      <button type="button" class="sector-pick type-pick" [attr.aria-expanded]="isFavoriteExpanded(view.group)"
                        (click)="selectFavoriteGroup(view.group)">
                        <span class="sector-name">{{ isFavoriteExpanded(view.group) ? '▾' : '▸' }} {{ view.group.name }}</span>
                        <span class="ipo-line">({{ view.coins.length }} {{ view.coins.length === 1 ? 'coin' : 'coins' }})</span>
                      </button>
                    </div>
                    @if (isFavoriteExpanded(view.group)) {
                      <ul class="industry-list favorite-list">
                        @for (coin of view.coins; track coin.id) {
                          <li class="sector-row">
                            <button type="button" class="favorite-star" [attr.data-star]="'f' + view.group.id + '-' + coin.id"
                              [attr.aria-label]="'Favorite ' + label(coin)" [attr.aria-pressed]="coin.favorite"
                              (click)="toggleFavorite(coin)">{{ coin.favorite ? '★' : '☆' }}</button>
                            <button type="button" class="sector-pick" (click)="selectCoin(coin.id)"
                              [attr.aria-current]="coin.id === selectedCoinId() ? 'true' : null">
                              <span class="sector-name">{{ coin.symbol }}</span>
                              @if (coin.name) { <span class="ipo-line">{{ coin.name }}</span> }
                            </button>
                          </li>
                        }
                      </ul>
                    }
                  </li>
                }
              </ul>
            }

            <p class="list-heading">Coin groups</p>
            <ul>
              @for (view of views(); track view.group.id) {
                <li>
                  <div class="sector-row etf-group-head" [attr.data-group-head]="view.group.id"
                    [class.dragging]="draggingKey() === 'g' + view.group.id">
                    <button type="button" class="drag-handle" [attr.data-move-group]="view.group.id"
                      [attr.aria-label]="'Move ' + view.group.name" aria-describedby="crypto-reorder-help"
                      [disabled]="!canReorder()" (pointerdown)="startGroupDrag($event, view.group)"
                      (keydown)="moveGroupWithKey($event, view.group)">⠿</button>
                    <button type="button" class="favorite-star" [attr.data-group-star]="view.group.id"
                      [attr.aria-label]="'Favorite group ' + view.group.name" [attr.aria-pressed]="view.group.favorite"
                      (click)="toggleGroupFavorite(view.group)">{{ view.group.favorite ? '★' : '☆' }}</button>
                    <button type="button" class="sector-pick type-pick" [attr.aria-expanded]="isExpanded(view.group)"
                      (click)="selectGroup(view.group)">
                      <span class="sector-name">{{ isExpanded(view.group) ? '▾' : '▸' }} {{ view.group.name }}</span>
                      <span class="ipo-line">({{ view.coins.length }} {{ view.coins.length === 1 ? 'coin' : 'coins' }})</span>
                    </button>
                  </div>
                  @if (isExpanded(view.group)) {
                    <ul class="industry-list">
                      @for (coin of view.coins; track coin.id) {
                        <li class="sector-row" [attr.data-coin-row]="view.group.id + '-' + coin.id"
                          [class.dragging]="draggingKey() === 'c' + view.group.id + '-' + coin.id">
                          <button type="button" class="drag-handle" [attr.data-move-coin]="view.group.id + '-' + coin.id"
                            [attr.aria-label]="'Move ' + label(coin)" aria-describedby="crypto-reorder-help"
                            [disabled]="!canReorder()" (pointerdown)="startCoinDrag($event, view.group, coin)"
                            (keydown)="moveCoinWithKey($event, view.group, coin)">⠿</button>
                          <button type="button" class="favorite-star" [attr.data-star]="view.group.id + '-' + coin.id"
                            [attr.aria-label]="'Favorite ' + label(coin)" [attr.aria-pressed]="coin.favorite"
                            (click)="toggleFavorite(coin)">{{ coin.favorite ? '★' : '☆' }}</button>
                          <button type="button" class="sector-pick" (click)="selectCoin(coin.id)"
                            [attr.aria-current]="coin.id === selectedCoinId() ? 'true' : null">
                            <span class="sector-name">{{ coin.symbol }}</span>
                            @if (coin.name) { <span class="ipo-line">{{ coin.name }}</span> }
                          </button>
                        </li>
                      } @empty {
                        <li class="research-note">No coin here yet. Use Add coin.</li>
                      }
                    </ul>
                  }
                </li>
              } @empty {
                <li class="research-note">{{ isFiltering() ? 'Nothing matches.' : 'None yet. Add a group.' }}</li>
              }
            </ul>
          </nav>
          <div class="sector-detail">
            @if (selectedGroup(); as group) {
              <app-crypto-analysis kind="GROUP" [name]="group.name" [symbol]="null" [symbols]="symbolsOf(group)" />
            } @else if (selectedCoin(); as coin) {
              <app-crypto-analysis kind="COIN" [name]="coin.name || coin.symbol" [symbol]="coin.symbol" />
            } @else {
              <div class="card research-card">
                <p class="research-note">Pick a coin or a group to see its AI analysis from Gemini or Groq. Drag the handle to
                  change the order, and use the star for favorites.</p>
              </div>
            }
          </div>
        </div>
        @if (dialog(); as mode) {
          <app-crypto-dialog [mode]="mode" [groups]="allGroups()" [preselected]="selectedGroupId()"
            (closed)="dialog.set(null)" (added)="afterAdd()" />
        }
      </div>
    </app-shell>
  `,
})
export class CryptoComponent implements OnInit {
  readonly catalog = signal<CryptoCatalog | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  readonly notice = signal('');
  readonly filter = signal('');
  /** The coin whose analysis is shown; it replaces the selected group. */
  readonly selectedCoinId = signal<number | null>(null);
  /** The group whose analysis is shown. */
  readonly selectedGroupId = signal<number | null>(null);
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  /** Which favorite groups are open in the list on top; separate from the main list. */
  private readonly openedFavorites = signal<ReadonlySet<number>>(new Set());
  readonly draggingKey = signal<string | null>(null);
  readonly announcement = signal('');
  /** Which dialog is open. */
  readonly dialog = signal<'group' | 'coin' | null>(null);

  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving rows of a filtered list would save only the rows shown. */
  readonly canReorder = computed(() => !!this.catalog() && !this.isFiltering() && !this.isLoading());
  readonly allGroups = computed(() => this.catalog()?.categories ?? []);
  private readonly coinById = computed(() => new Map((this.catalog()?.coins ?? []).map((coin) => [coin.id, coin])));
  readonly views = computed(() => viewGroups(this.allGroups(), this.coinById(), this.filter()));
  /** The favorite groups with their coins, for the list on top. A starred coin stays under its own group. */
  readonly favoriteViews = computed(() => this.views().filter((view) => view.group.favorite));
  readonly selectedGroup = computed(() => this.allGroups().find((group) => group.id === this.selectedGroupId()) ?? null);
  readonly selectedCoin = computed(() => this.coinById().get(this.selectedCoinId() ?? -1) ?? null);

  private readonly catalogService = inject(CryptoCatalogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly saves$ = new Subject<QueuedSave>();
  private endDrag: ((keep: boolean) => void) | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.endDrag?.(false));
    // One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved.
    this.saves$.pipe(
      concatMap((save) => save.request.pipe(
        map(() => ({ save, failed: false })),
        catchError((error: unknown) => {
          this.saveError.set(apiErrorMessage(error, save.failure));
          return of({ save, failed: true });
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ save, failed }) => {
      if (failed) {
        if (save.undo) {
          save.undo();
        } else {
          this.load();
        }
      }
    });
    this.load();
  }

  load(): void {
    this.loadError.set('');
    this.catalogService.getCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (catalog) => {
        this.isLoading.set(false);
        this.catalog.set(catalog);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.loadError.set(apiErrorMessage(error, 'The coins could not be loaded.'));
      },
    });
  }

  /** Opens or closes the group and shows its analysis. */
  selectGroup(group: CryptoGroup): void {
    this.pickGroup(group);
    this.toggleGroup(group.id);
  }

  /** Shows the group's analysis without opening or closing its list. */
  pickGroup(group: CryptoGroup): void {
    this.selectedGroupId.set(group.id);
    this.selectedCoinId.set(null);
  }

  selectCoin(id: number): void {
    this.selectedCoinId.set(id);
    this.selectedGroupId.set(null);
  }

  /** The tickers kept in the group, in the saved order. */
  symbolsOf(group: CryptoGroup): string[] {
    const coins = this.coinById();
    return group.coinIds.map((id) => coins.get(id)?.symbol).filter((symbol): symbol is string => !!symbol);
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  label(coin: CryptoCoin): string {
    return coin.name ? `${coin.symbol} ${coin.name}` : coin.symbol;
  }

  /** A filter opens every group it found something in. */
  isExpanded(group: CryptoGroup): boolean {
    return this.isFiltering() || this.opened().has(group.id);
  }

  toggleGroup(groupId: number): void {
    this.opened.update((ids) => toggled(ids, groupId));
  }

  /** Opens or closes a favorite group in the list on top and shows its analysis. */
  selectFavoriteGroup(group: CryptoGroup): void {
    this.pickGroup(group);
    this.openedFavorites.update((ids) => toggled(ids, group.id));
  }

  isFavoriteExpanded(group: CryptoGroup): boolean {
    return this.isFiltering() || this.openedFavorites().has(group.id);
  }

  /** Shows what was added. */
  afterAdd(): void {
    this.dialog.set(null);
    this.notice.set('Added.');
    this.load();
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFavorite(coin: CryptoCoin): void {
    const isFavorite = !coin.favorite;
    this.saveError.set('');
    this.markFavorite(coin.id, isFavorite);
    this.saves$.next({
      request: this.catalogService.setCoinFavorite(coin.id, isFavorite),
      failure: `The favorite ${this.label(coin)} could not be saved.`,
      undo: () => this.markFavorite(coin.id, !isFavorite),
    });
  }

  toggleGroupFavorite(group: CryptoGroup): void {
    const isFavorite = !group.favorite;
    this.saveError.set('');
    this.markGroupFavorite(group.id, isFavorite);
    this.saves$.next({
      request: this.catalogService.setGroupFavorite(group.id, isFavorite),
      failure: `The favorite group ${group.name} could not be saved.`,
      undo: () => this.markGroupFavorite(group.id, !isFavorite),
    });
  }

  private markGroupFavorite(groupId: number, favorite: boolean): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog, categories: catalog.categories.map((group) => (group.id === groupId ? { ...group, favorite } : group)),
    }));
  }

  private markFavorite(coinId: number, favorite: boolean): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog, coins: catalog.coins.map((coin) => (coin.id === coinId ? { ...coin, favorite } : coin)),
    }));
  }

  // ---- order ---------------------------------------------------------------------------------------------

  /** The mouse, pen or finger drags a group by its handle; Escape puts it back. */
  startGroupDrag(event: PointerEvent, group: CryptoGroup): void {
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

  startCoinDrag(event: PointerEvent, group: CryptoGroup, coin: CryptoCoin): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.catalog();
    this.draggingKey.set(`c${group.id}-${coin.id}`);
    this.endDrag = startPointerDrag({
      event, id: coin.id,
      ids: () => this.groupNow(group.id)?.coinIds ?? [],
      rowOf: (id) => this.host.nativeElement.querySelector(`[data-coin-row="${group.id}-${id}"]`),
      moveTo: (place) => this.moveCoin(group, coin, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => this.finishDrag(keep, before, () => this.keepCoinOrder(group, coin)),
    });
  }

  moveGroupWithKey(event: KeyboardEvent, group: CryptoGroup): void {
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

  moveCoinWithKey(event: KeyboardEvent, group: CryptoGroup, coin: CryptoCoin): void {
    const ids = this.groupNow(group.id)?.coinIds ?? [];
    const place = placeForKey(event.key, ids.indexOf(coin.id), ids.length);
    if (place === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    event.preventDefault();
    if (place !== ids.indexOf(coin.id) && place >= 0 && place < ids.length) {
      this.moveCoin(group, coin, place);
      this.keepCoinOrder(group, coin);
    }
  }

  private finishDrag(keep: boolean, before: CryptoCatalog | null, save: () => void): void {
    this.endDrag = null;
    this.draggingKey.set(null);
    if (!keep) {
      this.catalog.set(before);
    } else if (this.catalog() !== before) {
      save();
    }
  }

  private groupNow(groupId: number): CryptoGroup | undefined {
    return this.allGroups().find((group) => group.id === groupId);
  }

  private moveGroup(group: CryptoGroup, place: number): void {
    this.catalog.update((catalog) => {
      if (!catalog) {
        return catalog;
      }
      const byId = new Map(catalog.categories.map((other) => [other.id, other]));
      const reordered = moveItem(catalog.categories.map((other) => other.id), group.id, place)
        .map((id, index) => ({ ...byId.get(id)!, sortOrder: index + 1 }));
      return { ...catalog, categories: reordered };
    });
  }

  private moveCoin(group: CryptoGroup, coin: CryptoCoin, place: number): void {
    this.catalog.update((catalog) => catalog && ({
      ...catalog,
      categories: catalog.categories.map((other) =>
        other.id === group.id ? { ...other, coinIds: moveItem(other.coinIds, coin.id, place) } : other),
    }));
  }

  private keepGroupOrder(group: CryptoGroup): void {
    const ids = this.allGroups().map((other) => other.id);
    this.announcement.set(`${group.name} moved to position ${ids.indexOf(group.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.saves$.next({
      request: this.catalogService.saveGroupOrder(ids),
      failure: 'The order of the groups could not be saved.',
    });
  }

  private keepCoinOrder(group: CryptoGroup, coin: CryptoCoin): void {
    const ids = this.groupNow(group.id)?.coinIds ?? [];
    this.announcement.set(`${coin.symbol} moved to position ${ids.indexOf(coin.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.saves$.next({
      request: this.catalogService.saveCoinOrder(group.id, ids),
      failure: `The order of the coins in ${group.name} could not be saved.`,
    });
  }
}
