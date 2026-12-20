import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from "@angular/core";
import {
  WatchlistGroup,
  WatchlistMarket,
} from "../../../core/portfolio/wealth.models";
import { moveKey } from "../../../shared/utils/list-order";
import { EndDrag, followPointerDrag } from "../../../shared/utils/pointer-drag";
import { isDefaultWatchlist } from "../default-watchlist";

/**
 * The watchlist picker: find by name, choose, star, reorder or add a list. It only asks; the page holds the lists and
 * saves what changes.
 */
@Component({
  selector: "app-watchlist-dropdown",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [],
  templateUrl: "./watchlist-dropdown.component.html",
  styles: [":host { display:contents; }"],
})
export class WatchlistDropdownComponent implements OnDestroy {
  @Input({ required: true }) market: WatchlistMarket = "US";
  @Input({ required: true }) watchlists: WatchlistGroup[] = [];
  @Input() selectedId = "";
  @Input() selectedName = "";
  @Input() loading = false;
  @Input({ required: true }) favoritesListId = "";
  @Input() hasFavoriteSymbols = false;
  /** Watchlists whose star is being saved. */
  @Input() updatingIds: ReadonlySet<string> = new Set();
  @Input() open = false;

  @Output() readonly openChange = new EventEmitter<boolean>();
  @Output() readonly selected = new EventEmitter<string>();
  @Output() readonly favoriteToggled = new EventEmitter<WatchlistGroup>();
  /** Show the lists in this order of ids. */
  @Output() readonly orderChange = new EventEmitter<string[]>();
  /** Save the order shown. */
  @Output() readonly orderCommit = new EventEmitter<void>();
  @Output() readonly announce = new EventEmitter<string>();
  @Output() readonly add = new EventEmitter<void>();

  readonly isDefaultWatchlist = isDefaultWatchlist;
  /** Text typed in the filter box; matches watchlist names case-insensitively. */
  filter = "";
  /** The watchlist being dragged. */
  draggingWatchlistId: string | null = null;
  private endWatchlistDrag: EndDrag | null = null;

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  /** Focuses the filter box each time the dropdown opens, so the user can type straight away. */
  @ViewChild("watchlistFilterInput")
  set watchlistFilterInput(input: ElementRef<HTMLInputElement> | undefined) {
    input?.nativeElement.focus();
  }

  /** Watchlists of this page whose name contains the filter text (all of them when it is empty). */
  get filteredWatchlists(): WatchlistGroup[] {
    const filter = this.filter.trim().toLowerCase();
    return filter
      ? this.watchlists.filter((list) =>
          list.name.toLowerCase().includes(filter),
        )
      : this.watchlists;
  }

  /** The Favorites entry stays visible while it matches the filter. */
  get showFavoritesOption(): boolean {
    const filter = this.filter.trim().toLowerCase();
    return this.hasFavoriteSymbols && (!filter || "favorites".includes(filter));
  }

  /** Dragging a row of a filtered list would be ambiguous, so the handles wait until the search is cleared. */
  get canReorderWatchlists(): boolean {
    return !this.loading && !this.filter.trim() && this.watchlists.length > 1;
  }

  toggle(): void {
    this.filter = "";
    this.openChange.emit(!this.open);
  }

  trackWatchlist(_index: number, watchlist: WatchlistGroup): string {
    return watchlist.id;
  }

  isFavoriteWatchlist(watchlist: WatchlistGroup): boolean {
    return watchlist.isFavorite === true;
  }

  isFavoriteUpdating(watchlist: WatchlistGroup): boolean {
    return this.updatingIds.has(watchlist.id);
  }

  /** Typing a letter or digit on the closed dropdown opens it with that text already in the filter box. */
  openByTyping(event: KeyboardEvent): void {
    if (
      this.open ||
      event.key.length !== 1 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !event.key.trim()
    ) {
      return;
    }
    event.preventDefault();
    this.filter = event.key;
    this.openChange.emit(true);
  }

  /** Enter in the filter box opens the first match (Favorites first when it matches). */
  selectFirstFilteredWatchlist(): void {
    const first = this.showFavoritesOption
      ? this.favoritesListId
      : this.filteredWatchlists[0]?.id;
    if (first) {
      this.selected.emit(first);
    }
  }

  /** The mouse, pen or finger drags a watchlist by its handle; Escape puts it back. */
  startWatchlistDrag(event: PointerEvent, id: string): void {
    if (
      event.button !== 0 ||
      !this.canReorderWatchlists ||
      this.endWatchlistDrag
    ) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.watchlists;
    this.draggingWatchlistId = id;
    this.endWatchlistDrag = followPointerDrag(
      (pointerY) => this.dragWatchlistTo(id, pointerY),
      (keep) => {
        this.endWatchlistDrag = null;
        this.draggingWatchlistId = null;
        if (!keep) {
          this.orderChange.emit(before.map((watchlist) => watchlist.id));
        } else if (before !== this.watchlists) {
          this.orderCommit.emit();
        }
      },
    );
  }

  /** Arrow keys, Home and End move the focused handle's watchlist and save the new order. */
  moveWatchlistWithKey(event: KeyboardEvent, id: string): void {
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    const place = ids.indexOf(id);
    const target = {
      ArrowUp: place - 1,
      ArrowDown: place + 1,
      Home: 0,
      End: ids.length - 1,
    }[event.key];
    if (
      target === undefined ||
      !this.canReorderWatchlists ||
      this.endWatchlistDrag
    ) {
      return;
    }
    // The keys move the watchlist instead of scrolling the menu.
    event.preventDefault();
    if (target !== place && target >= 0 && target < ids.length) {
      const name = this.watchlists[place].name;
      this.orderChange.emit(moveKey(ids, id, target));
      this.announce.emit(`${name}: place ${target + 1} of ${ids.length}.`);
      this.orderCommit.emit();
      // Moving the row in the page can drop the keyboard focus.
      setTimeout(() =>
        this.host.nativeElement
          .querySelector<HTMLButtonElement>(`[data-move-id="${id}"]`)
          ?.focus(),
      );
    }
  }

  ngOnDestroy(): void {
    this.endWatchlistDrag?.(false);
  }

  /**
   * Closes the dropdown on any click outside it. Clicks inside stop propagation (see the .watchlist-dropdown
   * element), so they never reach this listener.
   */
  @HostListener("document:click")
  @HostListener("document:keydown.escape")
  closeOnOutsideClickOrEscape(): void {
    if (this.open) {
      this.openChange.emit(false);
    }
  }

  /** Puts the dragged watchlist before the first other row whose middle is below the pointer. */
  private dragWatchlistTo(id: string, pointerY: number): void {
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    const place = ids.filter((other) => {
      if (other === id) {
        return false;
      }
      const box = this.host.nativeElement
        .querySelector(`[data-watchlist-id="${other}"]`)
        ?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== ids.indexOf(id)) {
      this.orderChange.emit(moveKey(ids, id, place));
    }
  }
}
