const EDGE_PIXELS = 36;
const STEP_PIXELS = 12;

export interface PointerDrag<T = number> {
  event: PointerEvent;
  /** The row being dragged. */
  id: T;
  /** Every row of the list the row can move within, top to bottom. */
  ids: () => T[];
  rowOf: (id: T) => Element | null;
  moveTo: (place: number) => void;
  /** The list that scrolls while the pointer is near its top or bottom edge. */
  scrollBox: () => HTMLElement | null;
  /** Called once when the drag ends; keep is false when it was cancelled. */
  done: (keep: boolean) => void;
}

/**
 * Drags a row by pointer: the row goes before the first other row whose middle is above the pointer. Escape or a
 * cancelled pointer puts it back. Returns the function that ends the drag.
 */
export function startPointerDrag<T = number>(drag: PointerDrag<T>): (keep: boolean) => void {
  // Keeps the page from selecting text or scrolling under the pointer.
  drag.event.preventDefault();
  let ended = false;
  const move = (moved: PointerEvent) => {
    const above = drag
      .ids()
      .filter((id) => id !== drag.id)
      .filter((id) => {
        const box = drag.rowOf(id)?.getBoundingClientRect();
        return !!box && box.top + box.height / 2 < moved.clientY;
      }).length;
    if (above !== drag.ids().indexOf(drag.id)) {
      drag.moveTo(above);
    }
    scrollNear(drag.scrollBox(), moved.clientY);
  };
  const drop = () => end(true);
  const cancel = () => end(false);
  const escape = (key: KeyboardEvent) => {
    if (key.key === 'Escape') {
      end(false);
    }
  };
  // On the window, so the drag goes on while the row moves under the pointer.
  globalThis.addEventListener('pointermove', move);
  globalThis.addEventListener('pointerup', drop);
  globalThis.addEventListener('pointercancel', cancel);
  globalThis.addEventListener('keydown', escape);
  function end(keep: boolean): void {
    if (ended) {
      return;
    }
    ended = true;
    globalThis.removeEventListener('pointermove', move);
    globalThis.removeEventListener('pointerup', drop);
    globalThis.removeEventListener('pointercancel', cancel);
    globalThis.removeEventListener('keydown', escape);
    drag.done(keep);
  }
  return end;
}

function scrollNear(list: HTMLElement | null, pointerY: number): void {
  const box = list?.getBoundingClientRect();
  if (!list || !box?.height) {
    return;
  }
  if (pointerY < box.top + EDGE_PIXELS) {
    list.scrollTop -= STEP_PIXELS;
  } else if (pointerY > box.bottom - EDGE_PIXELS) {
    list.scrollTop += STEP_PIXELS;
  }
}
