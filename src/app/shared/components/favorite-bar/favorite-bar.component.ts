import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, input, output } from '@angular/core';
import { moveKey } from '../../../shared/utils/list-order';
import { EndDrag, followPointerDrag } from '../../../shared/utils/pointer-drag';

/** How far the pointer has to travel before a press on a chip is a drag and not a click. */
const DRAG_PIXELS = 5;

/** A favorite shown as a button: a watchlist, a sector or an ETF type. */
export interface Favorite<Id> {
  id: Id;
  name: string;
}

/**
 * The favorites pinned above a page's content. A button opens its item; dragging it (or the arrow keys, Home and End)
 * changes the order. It only asks; the page holds the items and saves the order.
 */
@Component({
  selector: 'app-favorite-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-bar.component.html',
  styleUrl: './favorite-bar.component.scss',
})
export class FavoriteBarComponent<Id extends string | number> implements OnDestroy {
  readonly favorites = input.required<readonly Favorite<Id>[]>();
  readonly selectedId = input<Id | null>(null);
  /** Names the group for screen readers, such as "Favorite sectors". */
  readonly label = input.required<string>();
  /** Shown without favorites; without it nothing is shown then. */
  readonly emptyText = input('');
  /** False while the saved order is not there to be replaced. */
  readonly canReorder = input(true);

  readonly selected = output<Id>();
  /** Show the favorites in this order of ids. */
  readonly orderChange = output<Id[]>();
  /** Save the order shown. */
  readonly orderCommit = output<void>();
  readonly announce = output<string>();

  /** The chip being dragged. */
  draggingId: Id | null = null;
  private endDrag: EndDrag | null = null;
  /** Set by a drag, so the click that follows its release does not open the list. */
  private dragged = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  select(id: Id): void {
    if (!this.dragged) {
      this.selected.emit(id);
    }
  }

  /** The mouse, pen or finger drags a chip; Escape puts it back. */
  press(event: PointerEvent, id: Id): void {
    if (event.button !== 0 || !this.isMovable() || this.endDrag) {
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
        setTimeout(() => (this.dragged = false));
      },
    );
  }

  /** Arrow keys, Home and End move the focused chip and save the new order. */
  moveWithKey(event: KeyboardEvent, id: Id): void {
    const ids = this.ids();
    const place = ids.indexOf(id);
    const target = {
      ArrowLeft: place - 1,
      ArrowUp: place - 1,
      ArrowRight: place + 1,
      ArrowDown: place + 1,
      Home: 0,
      End: ids.length - 1,
    }[event.key];
    if (target === undefined || !this.isMovable() || this.endDrag) {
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

  isMovable(): boolean {
    return this.canReorder() && this.favorites().length > 1;
  }

  ngOnDestroy(): void {
    this.endDrag?.(false);
  }

  private ids(): Id[] {
    return this.favorites().map((favorite) => favorite.id);
  }

  private chip(id: Id): HTMLButtonElement | null {
    return this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-favorite-id="${id}"]`);
  }

  /** The chips wrap, so one comes first when it is on a line above the pointer, or left of it on the same line. */
  private dragTo(id: Id, pointerX: number, pointerY: number): void {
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
