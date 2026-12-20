import { DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { placeForKey } from '../utils/list-order';
import { startPointerDrag } from '../utils/row-drag';

/** One row of a list that can be rearranged. */
export interface ReorderableRow<Id> {
  /** Unique on the page; draggingKey holds it while the row is dragged. */
  key: string;
  id: Id;
  /** The rows it can move among, top to bottom. */
  ids: () => Id[];
  /** Selects the element of one of those rows. */
  selector: (id: Id) => string;
  moveTo: (place: number) => void;
  /** Saves the order shown, after a move that changed it. */
  save: () => void;
}

export interface RowReorderOptions<Snapshot> {
  canReorder: () => boolean;
  /** The data the moves change, taken before a drag; a new value means something moved. */
  snapshot: () => Snapshot;
  /** Puts that data back after a cancelled drag. */
  restore: (snapshot: Snapshot) => void;
}

/**
 * Rearranges rows of the side list (.sector-list) by dragging their handle or with the arrow keys, Home and End.
 * Create it in a component's field initializer: it uses the component's injector.
 */
export class RowReorder<Snapshot> {
  readonly draggingKey = signal<string | null>(null);

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private endDrag: ((keep: boolean) => void) | null = null;

  constructor(private readonly options: RowReorderOptions<Snapshot>) {
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  /** Puts a row that is being dragged back. */
  cancel(): void {
    this.endDrag?.(false);
  }

  /** The mouse, pen or finger drags the row; Escape puts it back. */
  startDrag<Id>(event: PointerEvent, row: ReorderableRow<Id>): void {
    if (event.button !== 0 || !this.options.canReorder() || this.endDrag) {
      return;
    }
    const before = this.options.snapshot();
    this.draggingKey.set(row.key);
    this.endDrag = startPointerDrag<Id>({
      event,
      id: row.id,
      ids: row.ids,
      moveTo: row.moveTo,
      rowOf: (id) => this.host.nativeElement.querySelector(row.selector(id)),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => {
        this.endDrag = null;
        this.draggingKey.set(null);
        if (!keep) {
          this.options.restore(before);
        } else if (this.options.snapshot() !== before) {
          row.save();
        }
      },
    });
  }

  moveWithKey<Id>(event: KeyboardEvent, row: ReorderableRow<Id>): void {
    const ids = row.ids();
    const current = ids.indexOf(row.id);
    const place = placeForKey(event.key, current, ids.length);
    if (place === undefined || !this.options.canReorder() || this.endDrag) {
      return;
    }
    // The keys move the row instead of scrolling the list.
    event.preventDefault();
    if (place !== current && place >= 0 && place < ids.length) {
      row.moveTo(place);
      row.save();
    }
  }
}
