import {
  ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, input, output,
} from '@angular/core';
import { WatchlistGroup } from '../../../core/portfolio/wealth.models';
import { moveKey } from '../../../shared/utils/list-order';
import { EndDrag, followPointerDrag } from '../../../shared/utils/pointer-drag';

/** How far the pointer has to travel before a press on a chip is a drag and not a click. */
const DRAG_PIXELS = 5;

/**
 * The favorite watchlists pinned above the table. A chip opens its list; dragging it (or the arrow keys, Home and End)
 * changes the order. It only asks; the page holds the lists and saves the order.
 */
@Component({
  selector: 'app-favorite-watchlists',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-watchlists.component.html',
  styleUrl: './favorite-watchlists.component.scss',
})
export class FavoriteWatchlistsComponent implements OnDestroy {
  readonly favorites = input.required<WatchlistGroup[]>();
  readonly selectedId = input('');

  readonly selected = output<string>();
  /** Show the favorites in this order of ids. */
  readonly orderChange = output<string[]>();
  /** Save the order shown. */
  readonly orderCommit = output<void>();
  readonly announce = output<string>();

  /** The chip being dragged. */
  draggingId: string | null = null;
  private endDrag: EndDrag | null = null;
  /** Set by a drag, so the click that follows its release does not open the list. */
  private dragged = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  select(id: string): void {
    if (!this.dragged) {
      this.selected.emit(id);
    }
  }

  /** The mouse, pen or finger drags a chip; Escape puts it back. */
  press(event: PointerEvent, id: string): void {
    if (event.button !== 0 || this.favorites().length < 2 || this.endDrag) {
      return;
    }
    const before = this.ids();
    const { clientX, clientY } = event;
    this.dragged = false;
    this.endDrag = followPointerDrag(
      (pointerY, pointerX) => {
        if (!this.draggingId && Math.hypot(pointerX - clientX, pointerY - clientY) < DRAG_PIXELS) {
          return;
        }
        this.draggingId = id;
        this.dragged = true;
        this.dragTo(id, pointerX, pointerY);
      },
      (keep) => {
        this.endDrag = null;
        this.draggingId = null;
        const moved = this.ids().join() !== before.join();
        if (!keep && moved) {
          this.orderChange.emit(before);
        } else if (moved) {
          this.orderCommit.emit();
        }
        // The click of this release comes first; later clicks and key presses count again.
        setTimeout(() => this.dragged = false);
      },
    );
  }

  /** Arrow keys, Home and End move the focused chip and save the new order. */
  moveWithKey(event: KeyboardEvent, id: string): void {
    const ids = this.ids();
    const place = ids.indexOf(id);
    const target = {
      ArrowLeft: place - 1, ArrowUp: place - 1, ArrowRight: place + 1, ArrowDown: place + 1, Home: 0, End: ids.length - 1,
    }[event.key];
    if (target === undefined || ids.length < 2 || this.endDrag) {
      return;
    }
    // The keys move the chip instead of scrolling the page.
    event.preventDefault();
    if (target === place || target < 0 || target >= ids.length) {
      return;
    }
    const name = this.favorites()[place].name;
    this.orderChange.emit(moveKey(ids, id, target));
    this.announce.emit(`${name}: place ${target + 1} of ${ids.length}.`);
    this.orderCommit.emit();
    // Moving the chip in the page can drop the keyboard focus.
    setTimeout(() => this.chip(id)?.focus());
  }

  ngOnDestroy(): void {
    this.endDrag?.(false);
  }

  private ids(): string[] {
    return this.favorites().map((watchlist) => watchlist.id);
  }

  private chip(id: string): HTMLButtonElement | null {
    return this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-favorite-id="${id}"]`);
  }

  /** The chips wrap, so one comes first when it is on a line above the pointer, or left of it on the same line. */
  private dragTo(id: string, pointerX: number, pointerY: number): void {
    const ids = this.ids();
    const place = ids.filter((other) => {
      const box = other === id ? undefined : this.chip(other)?.getBoundingClientRect();
      return !!box && (box.bottom < pointerY || (box.top <= pointerY && box.left + box.width / 2 < pointerX));
    }).length;
    if (place !== ids.indexOf(id)) {
      this.orderChange.emit(moveKey(ids, id, place));
    }
  }
}
